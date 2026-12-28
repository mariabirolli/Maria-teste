// Envio pelo Resend (https://resend.com). Sem chave, a dona copia o link no painel.
export const temEmail = !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export async function enviaLink(para, link, novo) {
  if (!temEmail) return false;
  const [assunto, frase, botao] = novo
    ? ['Seu acesso ao Desafoga', 'Sua compra foi confirmada. Crie sua senha para começar:', 'Criar minha senha']
    : ['Nova senha no Desafoga', 'Você pediu para criar uma nova senha. Se não foi você, ignore este e-mail.', 'Criar nova senha'];
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM, to: [para], subject: assunto,
        text: `${frase}\n\n${link}\n\nO link vale por 7 dias.`,
        html: `<p>${frase}</p><p><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#c2134f;color:#fff;text-decoration:none">${botao}</a></p><p>O link vale por 7 dias.</p>`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) console.error('E-mail: o Resend respondeu', r.status);
    return r.ok;
  } catch (e) { console.error('E-mail:', e.name); return false; }
}
