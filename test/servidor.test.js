import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';

// IA de mentira: responde no formato da API para conferir o caminho inteiro.
let pedidoIA, respostaIA;
const falsa = createServer((req, res) => {
  let b = ''; req.on('data', (c) => (b += c)).on('end', () => {
    pedidoIA = JSON.parse(b);
    res.writeHead(respostaIA.status ?? 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(respostaIA.corpo));
  });
});
await new Promise((ok) => falsa.listen(0, ok));
const msg = (itens, stop_reason = 'end_turn') => ({ corpo: { id: 'msg_1', type: 'message', role: 'assistant', model: 'm', stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify({ itens }) }] } });

Object.assign(process.env, {
  DB_PATH: ':memory:', PORT: '0', ADMIN_EMAIL: 'dona@loja.com', ADMIN_PASSWORD: 'senhadona1', AI_DAILY_LIMIT: '3',
  ANTHROPIC_API_KEY: 'teste', ANTHROPIC_BASE_URL: `http://localhost:${falsa.address().port}`, HOTMART_HOTTOK: 'tok', KIWIFY_TOKEN: 'kiw', HOTMART_PRODUCT_ID: '77',
});
const { servidor } = await import('../src/server.js');
if (!servidor.listening) await new Promise((ok) => servidor.once('listening', ok));
const URL_ = `http://localhost:${servidor.address().port}`;
after(() => { servidor.close(); servidor.closeAllConnections(); falsa.close(); falsa.closeAllConnections(); });

function pessoa() {
  let ck = '';
  return async (metodo, rota, corpo, h = {}) => {
    const r = await fetch(URL_ + rota, { method: metodo, headers: { 'content-type': 'application/json', cookie: ck, ...h }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}) });
    const c = r.headers.get('set-cookie'); if (c) ck = c.split(';')[0];
    return { s: r.status, d: await r.json().catch(() => null) };
  };
}
const dona = pessoa();
async function compradora(email) {
  const { d } = await dona('POST', '/api/admin/compradoras', { email });
  const p = pessoa(), convite = d.link.split('convite=')[1];
  assert.equal((await p('POST', '/api/senha', { convite, senha: 'umasenhaboa', nome: 'Ana' })).s, 200);
  return { p, convite };
}

test('a dona entra e libera compradoras', async () => {
  assert.equal((await dona('GET', '/api/itens')).s, 401);
  assert.equal((await dona('POST', '/api/entrar', { email: 'dona@loja.com', senha: 'errada' })).s, 401);
  assert.equal((await dona('POST', '/api/entrar', { email: 'DONA@loja.com ', senha: 'senhadona1' })).s, 200);
  const { p, convite } = await compradora('ana@x.com');
  assert.equal((await p('GET', '/api/eu')).d.nome, 'Ana');
  assert.equal((await p('GET', '/api/admin/compradoras')).s, 403);
  assert.equal((await pessoa()('POST', '/api/senha', { convite, senha: 'outrasenha1' })).s, 404, 'o link só vale uma vez');
});

test('a IA organiza; se falhar ou passar do limite, entra o modo simples', async () => {
  const { p } = await compradora('ia@x.com');
  respostaIA = msg([{ titulo: 'Dentista', setor: 'saude', data: '2027-01-12', hora: '15:00', valor: null, nota: '', repete: '' }]);
  let r = await p('POST', '/api/organizar', { texto: 'dentista dia doze às 15h', hoje: '2026-12-28' });
  assert.equal(r.d.modo, 'ia'); assert.equal(r.d.itens[0].hora, '15:00');
  assert.match(pedidoIA.messages[0].content, /segunda-feira, 2026-12-28/);
  assert.equal(pedidoIA.output_config.format.type, 'json_schema');
  respostaIA = msg([], 'refusal');
  r = await p('POST', '/api/organizar', { texto: 'dentista amanhã', hoje: '2026-12-28' });
  assert.equal(r.d.modo, 'simples'); assert.equal(r.d.itens[0].data, '2026-12-29');
  respostaIA = { status: 401, corpo: { type: 'error', error: { type: 'authentication_error', message: 'x' } } };
  assert.equal((await p('POST', '/api/organizar', { texto: 'pagar luz', hoje: '2026-12-28' })).d.modo, 'simples');
  respostaIA = msg([]);
  assert.equal((await p('POST', '/api/organizar', { texto: 'pagar luz', hoje: '2026-12-28' })).d.modo, 'simples', 'passou do limite');
  assert.equal((await p('GET', '/api/itens')).d.length, 4);
});

test('uma compradora não vê nem mexe nos itens da outra', async () => {
  const { p: a } = await compradora('a@x.com'), { p: b } = await compradora('b@x.com');
  const { id } = (await a('POST', '/api/itens', { titulo: 'Segredo', setor: 'saude' })).d;
  assert.equal((await b('GET', '/api/itens')).d.length, 0);
  assert.equal((await b('PUT', '/api/itens/' + id, { titulo: 'x' })).s, 404);
  assert.equal((await b('POST', `/api/itens/${id}/feito`, { feito: true })).s, 404);
  await b('DELETE', '/api/itens/' + id);
  assert.equal((await a('GET', '/api/itens')).d.length, 1);
});

test('conta mensal cria a próxima ao marcar e desfaz ao desmarcar', async () => {
  const { p } = await compradora('m@x.com');
  const { id } = (await p('POST', '/api/itens', { titulo: 'Aluguel', setor: 'contas', data: '2027-01-31', repete: 'mensal' })).d;
  let r = (await p('POST', `/api/itens/${id}/feito`, { feito: true, hoje: '2027-01-30' })).d;
  assert.equal(r.novo.data, '2027-02-28');
  assert.equal((await p('POST', `/api/itens/${id}/feito`, { feito: true })).d.novo, null);
  const r2 = (await p('POST', `/api/itens/${r.novo.id}/feito`, { feito: true, hoje: '2027-02-28' })).d;
  assert.equal(r2.novo.data, '2027-03-31', 'volta ao dia 31');
  r = (await p('POST', `/api/itens/${r.novo.id}/feito`, { feito: false })).d;
  assert.equal(r.tirado, r2.novo.id);
});

test('Hotmart e Kiwify liberam e bloqueiam', async () => {
  const w = pessoa(), corpo = (event, id = 77) => ({ event, data: { product: { id }, buyer: { email: 'Compra@x.com', name: 'Bia' } } });
  const na = async (e) => (await dona('GET', '/api/admin/compradoras')).d.lista.find((u) => u.email === e);
  assert.equal((await w('POST', '/webhooks/hotmart', corpo('PURCHASE_APPROVED'))).s, 401);
  const t = { 'x-hotmart-hottok': 'tok' };
  await w('POST', '/webhooks/hotmart', corpo('PURCHASE_APPROVED', 5), t);
  assert.equal(await na('compra@x.com'), undefined, 'outro produto não libera');
  await w('POST', '/webhooks/hotmart', corpo('PURCHASE_APPROVED'), t);
  assert.equal((await na('compra@x.com')).ativa, 1);
  await w('POST', '/webhooks/hotmart', corpo('PURCHASE_REFUNDED'), t);
  assert.equal((await na('compra@x.com')).ativa, 0);
  const k = { webhook_event_type: 'order_approved', Customer: { email: 'kiwi@x.com', full_name: 'Kiwi' } };
  const s = createHmac('sha1', 'kiw').update(JSON.stringify(k)).digest('hex');
  assert.equal((await w('POST', '/webhooks/kiwify?signature=errada', k)).s, 401);
  assert.equal((await w('POST', '/webhooks/kiwify?signature=' + s, k)).s, 200);
  assert.equal((await na('kiwi@x.com')).ativa, 1);
});

test('bloquear derruba a sessão; apagar a conta apaga tudo', async () => {
  const { p } = await compradora('c@x.com');
  const u = (await dona('GET', '/api/admin/compradoras')).d.lista.find((x) => x.email === 'c@x.com');
  await dona('POST', `/api/admin/compradoras/${u.id}/acesso`, { ativa: false });
  assert.equal((await p('GET', '/api/itens')).s, 401);
  await dona('POST', `/api/admin/compradoras/${u.id}/acesso`, { ativa: true });
  assert.equal((await p('POST', '/api/entrar', { email: 'c@x.com', senha: 'umasenhaboa' })).s, 200);
  assert.equal((await p('DELETE', '/api/conta', { senha: 'x' })).s, 403);
  assert.equal((await p('DELETE', '/api/conta', { senha: 'umasenhaboa' })).s, 200);
  assert.ok(!(await dona('GET', '/api/admin/compradoras')).d.lista.some((x) => x.email === 'c@x.com'));
});

test('recusa pedidos vindos de outro site', async () => {
  assert.equal((await dona('POST', '/api/itens', { titulo: 'x' }, { origin: 'https://malvado.com' })).s, 403);
  assert.equal((await dona('POST', '/api/itens', { titulo: 'x' }, { 'content-type': 'text/plain' })).s, 415);
  const r = await fetch(URL_ + '/api/itens', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{ruim' });
  assert.equal(r.status, 400);
});
