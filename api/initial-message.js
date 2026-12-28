export default function handler(_request, response) {
  response.setHeader("Cache-Control", "no-store");
  return response.status(503).json({
    error: "Publicação indisponível: a autenticação administrativa e a integração segura com o GitHub ainda não foram configuradas."
  });
}
