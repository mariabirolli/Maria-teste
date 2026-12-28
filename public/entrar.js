const $ = (id) => document.getElementById(id);
async function manda(rota, corpo) {
  const r = await fetch('/api' + rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).catch(() => null);
  if (!r) throw new Error('Sem conexão. Confira a internet.');
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || 'Algo deu errado. Tente de novo.');
  return d;
}
const mostra = (id) => { for (const f of ['f-entrar', 'f-link', 'f-senha']) $(f).hidden = f !== id; };
const envia = (form, msg, fn) => $(form).addEventListener('submit', async (e) => {
  e.preventDefault(); const b = e.submitter ?? $(form).querySelector('.botao'); b.disabled = true; $(msg).textContent = '';
  try { await fn(); } catch (err) { $(msg).textContent = err.message; } finally { b.disabled = false; }
});
envia('f-entrar', 'msg', async () => { await manda('/entrar', { email: $('email').value, senha: $('senha').value }); location.href = '/app'; });
envia('f-link', 'msg2', async () => { await manda('/pedir-link', { email: $('email2').value }); $('msg2').textContent = 'Se este e-mail tem acesso, o link chega em alguns minutos. Olhe também o spam.'; });
$('pedir').onclick = () => { $('email2').value = $('email').value; mostra('f-link'); };
$('voltar').onclick = () => mostra('f-entrar');

async function abreConvite() {
  const convite = /^#convite=([\w-]+)$/.exec(location.hash)?.[1];
  if (!convite) return;
  history.replaceState(null, '', '/entrar');
  try {
    const u = await manda('/convite', { convite });
    $('quem').textContent = `Seu acesso é com ${u.email}.`; $('usuario').value = u.email; $('nome').value = u.nome; mostra('f-senha');
    envia('f-senha', 'msg3', async () => { await manda('/senha', { convite, senha: $('nova').value, nome: $('nome').value }); location.href = '/app'; });
  } catch (e) { $('msg').textContent = e.message; }
}
abreConvite();
addEventListener('hashchange', abreConvite);
