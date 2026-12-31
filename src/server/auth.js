import { betterAuth } from "better-auth";
import { twoFactor } from "better-auth/plugins";
import { Pool } from "pg";
import { PostgresDialect } from "kysely";
import { sendAuthEmail } from "./email.js";

const connectionString = process.env.DATABASE_URL_AUTH || process.env.DATABASE_URL_TEST;
if (!connectionString) throw new Error("DATABASE_URL_AUTH não configurada.");
if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) {
  throw new Error("BETTER_AUTH_SECRET ausente ou inválida.");
}
const betterAuthUrl = process.env.BETTER_AUTH_URL
  || (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "");
if (!betterAuthUrl) throw new Error("BETTER_AUTH_URL não configurada.");

export const pool = new Pool({
  connectionString,
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000
});

const trustedOrigins = [betterAuthUrl];

// Preview deployments receive unique Vercel hostnames. Trust only this project's
// deployment host pattern, and only in Preview; production stays exact-origin.
if (process.env.VERCEL_ENV === "preview") {
  trustedOrigins.push("https://musiklist-*-denisdmms-projects.vercel.app");
}

export const auth = betterAuth({
  appName: "Orquestra Ahava",
  baseURL: betterAuthUrl,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins,
  database: {
    dialect: new PostgresDialect({ pool }),
    type: "postgres",
    schemaName: "musiklist_auth"
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url }) => {
      // Better Auth gera um endpoint de API com o token no último segmento.
      // O usuário deve abrir a página estática, que envia o token no POST
      // /api/auth/reset-password, em vez de navegar para o endpoint da API.
      const generatedUrl = new URL(url);
      const token = generatedUrl.pathname.split("/").filter(Boolean).at(-1);
      if (!token) throw new Error("Não foi possível extrair o token de redefinição.");

      const resetPageUrl = new URL("/reset-password.html", betterAuthUrl);
      resetPageUrl.searchParams.set("token", token);

      await sendAuthEmail({
        to: user.email,
        subject: "Redefinição de senha — Orquestra Ahava",
        text: `Foi solicitada a redefinição da sua senha. Acesse este link para continuar: ${resetPageUrl.toString()}\n\nSe você não solicitou, ignore este e-mail.`
      });
    }
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await pool.query(
            'UPDATE musiklist_auth."user" SET "twoFactorEnabled" = TRUE WHERE id = $1',
            [user.id]
          );
        }
      }
    }
  },
  plugins: [
    twoFactor({
      issuer: "Orquestra Ahava",
      otpOptions: {
        period: 5,
        storeOTP: "hashed",
        allowedAttempts: 5,
        async sendOTP({ user, otp }) {
          await sendAuthEmail({
            to: user.email,
            subject: "Código de acesso — Orquestra Ahava",
            text: `Seu código de acesso é: ${otp}\n\nEle expira em 5 minutos. Se você não tentou entrar, ignore este e-mail.`
          });
        }
      }
    })
  ]
});
