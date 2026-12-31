export default function handler(_request, response) {
  response.setHeader("Cache-Control", "no-store");
  const authUrl = process.env.NEON_AUTH_BASE_URL;
  if (!authUrl) {
    return response.status(503).json({ error: "NEON_AUTH_BASE_URL não está configurada neste ambiente." });
  }
  return response.status(200).json({ authUrl });
}
