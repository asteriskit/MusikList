import { pool } from "../src/server/auth.js";
import { getPublicHome } from "../src/server/public-data.js";

export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed" });
  }
  response.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=86400");
  try {
    return response.status(200).json(await getPublicHome(pool));
  } catch (error) {
    console.error("[public-home] read failed", { message: error?.message });
    return response.status(503).json({ error: "Não foi possível carregar a página inicial." });
  }
}
