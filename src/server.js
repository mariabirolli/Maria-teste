import express from 'express';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { limpaItem, dataValida, proximaData } from '../public/organizar.js';
import { sql, transacao, criaHashSenha, confereSenha, criaSessao, leSessao, apagaSessao, criaConvite, leConvite, limpaEmail, porEmail, liberaAcesso, bloqueiaAcesso } from './banco.js';
import { organiza, temIA } from './ia.js';
import { enviaLink, temEmail } from './email.js';
import { leHotmart, leKiwify } from './vendas.js';

const PORTA = process.env.PORT || 3000;
const BASE = (process.env.BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORTA}`).replace(/\/$/, '');
const SEGURO = BASE.startsWith('https://');
const LIMITE_IA = Number(process.env.AI_DAILY_LIMIT) || 30;
const pub = fileURLToPath(new URL('../public/', import.meta.url));

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const link = (u) => (/^(https:\/\/|mailto:)/.test(u ?? '') ? u : '');
const CHECKOUT = link(process.env.CHECKOUT_URL), CONTATO = link(process.env.SUPPORT_URL);
const pagina = (nome, troca = (h) => h) => {
  const html = troca(readFileSync(pub + nome + '.html', 'utf8')
    .replaceAll('<!--CONTATO-->', CONTATO ? `<a href="${esc(CONTATO)}">Falar com o suporte</a>` : ''));
  return (_req, res) => res.type('html').send(html);
};

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    ...(SEGURO && { 'Strict-Transport-Security': 'max-age=31536000' }),
  });
  next();
});
app.use(express.json({ limit: '200kb', verify: (req, _res, buf) => { req.raw = buf; } }));

// Freia tentativas repetidas (senha, pedidos de link).
const tentativas = new Map();
setInterval(() => { for (const [k, v] of tentativas) if (v.ate < Date.now()) tentativas.delete(k); }, 60_000).unref();
function passou(chave, max, minutos) {
  let v = tentativas.get(chave);
  if (!v || v.ate < Date.now()) tentativas.set(chave, v = { n: 0, ate: Date.now() + minutos * 60_000 });
  return ++v.n > max;
}
const erro = (res, status, msg) => res.status(status).json({ erro: msg });
const cookie = (req) => /(?:^|;\s*)sessao=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
const poeCookie = (res, t) => res.cookie('sessao', t, { httpOnly: true, sameSite: 'lax', secure: SEGURO, maxAge: 60 * 86400_000 });
const linkSenha = (id) => `${BASE}/entrar#convite=${criaConvite(id)}`;

/* ---------- avisos das plataformas de venda ---------- */
const webhook = (le) => async (req, res) => {
  const v = le(req);
  if (!v) return erro(res, 401, 'assinatura inválida');
  const email = limpaEmail(v.email);
  if (v.acao === 'ignorar') return res.json({ ok: true });
  if (!email) return erro(res, 422, 'sem e-mail');
  if (v.acao === 'bloquear') {
    const u = porEmail(email);
    if (u) bloqueiaAcesso(u.id);
  } else {
    const jaTinha = porEmail(email);
    const u = liberaAcesso(email, v.nome, req.path.split('/').pop());
    // Plataformas repetem avisos: só manda e-mail na primeira vez.
    if (!u.senha && !(jaTinha?.ativa)) await enviaLink(email, linkSenha(u.id), true);
  }
  res.json({ ok: true });
};
app.post('/webhooks/hotmart', webhook(leHotmart));
app.post('/webhooks/kiwify', webhook(leKiwify));

/* ---------- entrada ---------- */
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    const o = req.get('origin');
    if (o && o !== BASE && new URL(o === 'null' ? 'http://x' : o).host !== req.get('host')) return erro(res, 403, 'Origem não permitida.');
    if (!req.is('json')) return erro(res, 415, 'Formato não aceito.');
  }
  req.body ??= {};
  next();
});

app.post('/api/entrar', async (req, res) => {
  const email = limpaEmail(req.body.email) ?? '';
  if (passou('ip' + req.ip, 30, 15) || passou('em' + email, 10, 15)) return erro(res, 429, 'Muitas tentativas. Espere 15 minutos e tente de novo.');
  const u = porEmail(email);
  if (!(await confereSenha(String(req.body.senha ?? '').slice(0, 200), u?.senha))) return erro(res, 401, 'E-mail ou senha incorretos.');
  if (!u.ativa) return erro(res, 403, 'Seu acesso está suspenso. Fale com o suporte.');
  poeCookie(res, criaSessao(u.id));
  res.json({ ok: true, admin: !!u.admin });
});
app.post('/api/pedir-link', async (req, res) => {
  if (!temEmail) return erro(res, 503, 'O envio por e-mail ainda não está ligado. Fale com o suporte para receber seu link.');
  const email = limpaEmail(req.body.email);
  if (!email) return erro(res, 422, 'Confira o e-mail.');
  if (passou('li' + req.ip, 10, 60) || passou('le' + email, 3, 60)) return erro(res, 429, 'Você já pediu o link algumas vezes. Olhe o spam ou tente daqui a uma hora.');
  const u = porEmail(email);
  // Responde sem esperar o envio, para não revelar se o e-mail existe.
  if (u?.ativa) enviaLink(email, linkSenha(u.id), !u.senha);
  res.json({ ok: true });
});
app.post('/api/convite', (req, res) => {
  const u = leConvite(req.body.convite);
  if (!u) return erro(res, 404, 'Este link venceu ou já foi usado. Peça um novo.');
  res.json({ email: u.email, nome: u.nome });
});
app.post('/api/senha', async (req, res) => {
  const senha = String(req.body.senha ?? '');
  if (senha.length < 8 || senha.length > 200) return erro(res, 422, 'A senha precisa ter pelo menos 8 caracteres.');
  if (!leConvite(req.body.convite)) return erro(res, 404, 'Este link venceu ou já foi usado. Peça um novo.');
  const h = await criaHashSenha(senha);
  const u = leConvite(req.body.convite);
  if (!u) return erro(res, 404, 'Este link venceu ou já foi usado. Peça um novo.');
  const nome = String(req.body.nome ?? '').trim().slice(0, 100) || u.nome;
  transacao(() => {
    sql('UPDATE usuarias SET senha = ?, nome = ? WHERE id = ?').run(h, nome, u.id);
    sql('DELETE FROM convites WHERE usuaria_id = ?').run(u.id);
    sql('DELETE FROM sessoes WHERE usuaria_id = ?').run(u.id);
  });
  poeCookie(res, criaSessao(u.id));
  res.json({ ok: true });
});
app.post('/api/sair', (req, res) => {
  const t = cookie(req);
  if (t) apagaSessao(t);
  res.clearCookie('sessao').json({ ok: true });
});

/* ---------- daqui para baixo, só com login ---------- */
app.use('/api', (req, res, next) => {
  req.eu = leSessao(cookie(req));
  if (!req.eu) return erro(res, 401, 'Entre de novo para continuar.');
  next();
});

const CAMPOS = 'id, titulo, setor, data, hora, valor, nota, repete, feito_em AS feitoEm';
const pega = (id, eu) => sql(`SELECT ${CAMPOS}, repete_dia, veio_de FROM itens WHERE id = ? AND usuaria_id = ?`).get(Number(id) || 0, eu);
const mostra = (id, eu) => sql(`SELECT ${CAMPOS} FROM itens WHERE id = ? AND usuaria_id = ?`).get(id, eu);
function insere(eu, i, veioDe = null, dia = null) {
  const r = sql(`INSERT INTO itens (usuaria_id, titulo, setor, data, hora, valor, nota, repete, repete_dia, veio_de) VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(eu, i.titulo, i.setor, i.data, i.hora, i.valor, i.nota, i.repete, dia ?? (i.data ? Number(i.data.slice(8)) : null), veioDe);
  return mostra(Number(r.lastInsertRowid), eu);
}
// "Hoje" é o do aparelho dela, não o do servidor.
const hojeDela = (req) => (dataValida(req.body.hoje) ? req.body.hoje : new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10));

app.get('/api/eu', (req, res) => res.json({ nome: req.eu.nome, email: req.eu.email, admin: !!req.eu.admin }));
app.get('/api/itens', (req, res) => res.json(sql(`SELECT ${CAMPOS} FROM itens WHERE usuaria_id = ?`).all(req.eu.id)));

app.post('/api/organizar', async (req, res) => {
  const texto = String(req.body.texto ?? '').trim();
  if (!texto) return erro(res, 422, 'Escreva alguma coisa primeiro.');
  if (texto.length > 5000) return erro(res, 422, 'Texto muito longo. Divida em duas partes.');
  if (passou('org' + req.eu.id, 10, 1)) return erro(res, 429, 'Espere um minutinho e tente de novo.');
  const eu = req.eu.id, dia = new Date().toISOString().slice(0, 10);
  let usarIA = temIA;
  if (temIA) {
    sql('INSERT INTO uso_ia VALUES (?,?,1) ON CONFLICT DO UPDATE SET vezes = vezes + 1').run(eu, dia);
    usarIA = sql('SELECT vezes FROM uso_ia WHERE usuaria_id = ? AND dia = ?').get(eu, dia).vezes <= LIMITE_IA;
  }
  const { itens, modo } = await organiza(texto, hojeDela(req), usarIA);
  if (!sql('SELECT 1 FROM usuarias WHERE id = ?').get(eu)) return erro(res, 401, 'Conta apagada.');
  res.json({ modo, itens: transacao(() => itens.map((i) => insere(eu, i))) });
});
app.post('/api/itens', (req, res) => {
  const i = limpaItem(req.body);
  if (!i) return erro(res, 422, 'Dê um nome para o item.');
  res.json(insere(req.eu.id, i));
});
app.put('/api/itens/:id', (req, res) => {
  const antes = pega(req.params.id, req.eu.id), i = limpaItem(req.body);
  if (!antes) return erro(res, 404, 'Este item não existe mais.');
  if (!i) return erro(res, 422, 'Dê um nome para o item.');
  const dia = i.data === antes.data ? antes.repete_dia : i.data ? Number(i.data.slice(8)) : null;
  sql('UPDATE itens SET titulo=?, setor=?, data=?, hora=?, valor=?, nota=?, repete=?, repete_dia=? WHERE id=?')
    .run(i.titulo, i.setor, i.data, i.hora, i.valor, i.nota, i.repete, dia, antes.id);
  res.json(mostra(antes.id, req.eu.id));
});
app.post('/api/itens/:id/feito', (req, res) => {
  const i = pega(req.params.id, req.eu.id), feito = req.body.feito === true, hoje = hojeDela(req);
  if (!i) return erro(res, 404, 'Este item não existe mais.');
  let novo = null, tirado = null;
  if (feito !== !!i.feitoEm) transacao(() => {
    sql('UPDATE itens SET feito_em = ? WHERE id = ?').run(feito ? hoje : null, i.id);
    const filho = sql('SELECT id, feito_em FROM itens WHERE veio_de = ? AND usuaria_id = ?').get(i.id, req.eu.id);
    if (feito && i.repete && i.data && !filho) novo = insere(req.eu.id, { ...i, data: proximaData(i.data, i.repete, i.repete_dia, hoje) }, i.id, i.repete_dia);
    if (!feito && filho && !filho.feito_em) { sql('DELETE FROM itens WHERE id = ?').run(filho.id); tirado = filho.id; }
  });
  res.json({ item: mostra(i.id, req.eu.id), novo, tirado });
});
app.delete('/api/itens/:id', (req, res) => {
  sql('DELETE FROM itens WHERE id = ? AND usuaria_id = ?').run(Number(req.params.id) || 0, req.eu.id);
  res.json({ ok: true });
});
app.delete('/api/conta', async (req, res) => {
  if (req.eu.admin) return erro(res, 403, 'A conta da dona não pode ser apagada por aqui.');
  if (passou('ap' + req.eu.id, 10, 15)) return erro(res, 429, 'Muitas tentativas. Espere 15 minutos.');
  if (!(await confereSenha(String(req.body.senha ?? '').slice(0, 200), req.eu.senha))) return erro(res, 403, 'Senha incorreta.');
  sql('DELETE FROM usuarias WHERE id = ?').run(req.eu.id);
  res.clearCookie('sessao').json({ ok: true });
});

/* ---------- painel da dona ---------- */
app.use('/api/admin', (req, res, next) => (req.eu.admin ? next() : erro(res, 403, 'Só a dona da loja entra aqui.')));
const lista = () => sql(`SELECT id, email, nome, ativa, admin, origem, criada_em AS criadaEm, senha IS NOT NULL AS entrou FROM usuarias ORDER BY id DESC`).all();
app.get('/api/admin/compradoras', (_req, res) => res.json({ temEmail, temIA, lista: lista() }));
app.post('/api/admin/compradoras', async (req, res) => {
  const email = limpaEmail(req.body.email);
  if (!email) return erro(res, 422, 'Confira o e-mail.');
  const u = liberaAcesso(email, req.body.nome, 'manual');
  if (u.senha) return res.json({ lista: lista(), jaEntra: true });
  const l = linkSenha(u.id);
  res.json({ link: l, enviado: await enviaLink(email, l, true), lista: lista() });
});
app.post('/api/admin/compradoras/:id/link', (req, res) => {
  const u = sql('SELECT * FROM usuarias WHERE id = ? AND ativa = 1').get(Number(req.params.id) || 0);
  if (!u) return erro(res, 404, 'Libere o acesso antes de criar o link.');
  res.json({ link: linkSenha(u.id) });
});
app.post('/api/admin/compradoras/:id/acesso', (req, res) => {
  const id = Number(req.params.id) || 0;
  if (req.body.ativa === true) sql('UPDATE usuarias SET ativa = 1 WHERE id = ?').run(id);
  else bloqueiaAcesso(id);
  res.json({ lista: lista() });
});
app.use('/api', (_req, res) => erro(res, 404, 'Não encontrado.'));

/* ---------- páginas ---------- */
const COMPRA = CHECKOUT ? `<a class="botao" href="${esc(CHECKOUT)}">Quero o Desafoga</a>` : '<span class="breve">Vendas abrem em breve</span>';
app.get('/', pagina('vendas', (h) => h.replaceAll('<!--COMPRAR-->', COMPRA)
  .replaceAll('<!--PRECO-->', process.env.PRICE_TEXT ? `<p class="preco">${esc(process.env.PRICE_TEXT)}</p>` : '')));
app.get('/app', pagina('app'));
app.get('/demo', pagina('app', (h) => h.replace('<html', '<html data-demo')));
app.get('/entrar', pagina('entrar'));
app.get('/admin', pagina('admin'));
app.get('/saude', (_req, res) => res.json({ ok: true }));
app.use(express.static(pub, { index: false }));
app.use((_req, res) => res.status(404).type('text').send('Página não encontrada.'));
app.use((e, _req, res, _next) => {
  if (e.status >= 400 && e.status < 500) return erro(res, e.status, 'Pedido inválido.');
  console.error(e);
  erro(res, 500, 'Algo deu errado aqui. Tente de novo.');
});

/* ---------- conta da dona ---------- */
const dona = limpaEmail(process.env.ADMIN_EMAIL), senhaDona = process.env.ADMIN_PASSWORD;
if (dona) {
  liberaAcesso(dona, '', 'dona');
  sql('UPDATE usuarias SET admin = 1 WHERE email = ?').run(dona);
  if (!porEmail(dona).senha && senhaDona?.length >= 8) sql('UPDATE usuarias SET senha = ? WHERE email = ?').run(await criaHashSenha(senhaDona), dona);
  if (!porEmail(dona).senha) console.warn('ADMIN_PASSWORD precisa ter pelo menos 8 caracteres.');
}
export const servidor = app.listen(PORTA, () => console.log(`Desafoga em ${BASE} | IA: ${temIA ? 'ligada' : 'desligada'} | e-mail: ${temEmail ? 'ligado' : 'desligado'}`));
