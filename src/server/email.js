export async function sendAuthEmail({ to, subject, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.AUTH_EMAIL_FROM || "Orquestra Ahava <onboarding@resend.dev>";
  if (!apiKey) throw new Error("RESEND_API_KEY não está configurada.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ from, to: [to], subject, text })
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("[auth-email] provider rejected message", {
      status: response.status,
      detail: detail.slice(0, 300)
    });
    throw new Error("O provedor de e-mail não aceitou o envio.");
  }
}
