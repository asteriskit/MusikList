import { neon } from "@neondatabase/serverless";

export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed" });
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return response.status(503).json({ error: "Database connection is not configured" });
  }

  try {
    const sql = neon(connectionString);
    await sql`SELECT 1 AS connected`;
    return response.status(200).json({ status: "ok", database: "connected" });
  } catch {
    return response.status(503).json({ error: "Database connection failed" });
  }
}
