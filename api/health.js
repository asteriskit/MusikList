import { neon } from "@neondatabase/serverless";

export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed" });
  }

  const connectionString = process.env.DATABASE_URL_TEST;
  if (!connectionString) {
    return response.status(503).json({ error: "Test database connection is not configured" });
  }

  try {
    const sql = neon(connectionString);
    const [databaseRole] = await sql`
      SELECT
        current_user AS db_user,
        rolsuper,
        rolbypassrls
      FROM pg_roles
      WHERE rolname = current_user
    `;

    return response.status(200).json({
      status: "ok",
      database: "connected",
      role: databaseRole,
    });
  } catch {
    return response.status(503).json({ error: "Database connection failed" });
  }
}
