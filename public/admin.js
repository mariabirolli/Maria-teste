const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let lista = [];
async function pede(metodo, rota, corpo) {
  const r = await fetch('/api/admin/compradoras' + rota, { method: metodo, headers: { 'content-type': 'application/json' }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}) }).catch(() => null);
  if (!r) throw new Error('Sem conexão. Confira a internet.');
  if (r.status === 401) location.href = '/entrar';
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || 'Algo deu errado.');
  if (d.lista) { lista = d.lista; desenha(); }
  return d;
}
const ORIGEM = { manual: 'liberada por você', hotmart: 'Hotmart', kiwify: 'Kiwify', dona: 'sua conta' };
function desenha() {
  const q = $('busca').value.trim().toLowerCase();
  $('lista').innerHTML = lista.filter((u) => (u.email + ' ' + u.nome).toLowerCase().includes(q)).map((u) => `<div class="p"><div><b>${esc(u.nome || u.email)}</b><small>${u.nome ? esc(u.email) + ' · ' : ''}${ORIGEM[u.origem] ?? esc(u.origem)} · ${!u.ativa ? 'bloqueada' : u.entrou ? 'ativa' : 'ainda não criou a senha'}</small></div>${u.admin ? '' : `${u.ativa ? `<button type="button" data-link="${u.id}">${u.entrou ? 'Link de senha nova' : 'Link de acesso'}</button>` : ''}<button type="button" data-acesso="${u.id}" data-ativa="${u.ativa ? '' : 1}">${u.ativa ? 'Bloquear' : 'Liberar'}</button>`}</div>`).join('') || '<p>Ninguém por aqui.</p>';
}
function mostraLink(l, t) { $('link-t').textContent = t; $('link-v').value = l; $('link').hidden = false; $('link').scrollIntoView({ block: 'center' }); }
const tenta = async (fn) => { $('msg').textContent = ''; $('link').hidden = true; try { await fn(); } catch (e) { $('msg').textContent = e.message; } };
$('novo').addEventListener('submit', (e) => {
  e.preventDefault();
  tenta(async () => {
    const r = await pede('POST', '', { email: $('email').value, nome: $('nome').value }); e.target.reset();
    if (r.jaEntra) $('msg').textContent = 'Ela já tem senha: é só entrar normalmente.';
    else mostraLink(r.link, r.enviado ? 'Enviamos este link por e-mail. Se preferir, mande também por mensagem.' : 'Mande este link para a compradora criar a senha. Vale por 7 dias.');
  });
});
$('lista').addEventListener('click', (e) => {
  const d = e.target.dataset;
  if (d.link) tenta(async () => mostraLink((await pede('POST', `/${d.link}/link`)).link, 'Mande este link só para a dona do e-mail. Vale por 7 dias.'));
  if (d.acesso) tenta(() => pede('POST', `/${d.acesso}/acesso`, { ativa: !!d.ativa }));
});
$('copiar').onclick = async () => { $('link-v').select(); try { await navigator.clipboard.writeText($('link-v').value); $('link-t').textContent = 'Link copiado.'; } catch { document.execCommand('copy'); } };
$('busca').addEventListener('input', desenha);
tenta(async () => {
  const r = await pede('GET', '');
  $('estado').textContent = `Inteligência artificial ${r.temIA ? 'ligada' : 'desligada (falta a chave ANTHROPIC_API_KEY)'}. Envio de e-mails ${r.temEmail ? 'ligado' : 'desligado: copie o link e mande você mesma'}.`;
});
