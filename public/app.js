import { SETORES, somaDias, somaMeses, diaDaSemana } from './organizar.js';
import { criaApi } from './api.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const demo = 'demo' in document.documentElement.dataset || !!window.desafogaDemo;
const api = criaApi(demo, hoje());

const DESENHOS = {
  contas: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  mercado: '<path d="M3 4h2l2.5 11h10L20 7H6"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="16" cy="19.5" r="1.4"/>',
  saude: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11zM12 10v5M9.500 12.500h5"/>',
  compromissos: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  casa: '<path d="m4 11 8-7 8 7v9H4zM10 20v-6h4v6"/>',
  familia: '<circle cx="8" cy="7" r="3"/><circle cx="17" cy="11" r="2.200"/><path d="M2.500 20c0-5 2-7 5.500-7s5.500 2 5.500 7M14.500 16c3-1.500 6.500 0 6.500 4"/>',
  pets: '<path d="M8 17c0-3 2-5 4-5s4 2 4 5-2 3-4 3-4 0-4-3z"/><circle cx="5.500" cy="11.500" r="1.600"/><circle cx="9.500" cy="6.500" r="1.600"/><circle cx="14.500" cy="6.500" r="1.600"/><circle cx="18.500" cy="11.500" r="1.600"/>',
  trabalho: '<rect x="3" y="8" width="18" height="12" rx="2.500"/><path d="M9 8V5h6v3M3 13h18"/>',
  beleza: '<path d="M12 21c-5 0-8-3-8-8 4 0 7 2 8 8zM12 21c5 0 8-3 8-8-4 0-7 2-8 8zM12 15c-3-4-3-8 0-12 3 4 3 8 0 12z"/>',
  outros: '<path d="M5 4h14v11l-5 5H5zM14 20v-5h5"/>',
};
const setorDe = (id) => SETORES.find((s) => s.id === id) ?? SETORES[SETORES.length - 1];
const icone = (id) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="color:${setorDe(id).cor}">${DESENHOS[id] ?? DESENHOS.outros}</svg>`;

const utc = (iso) => new Date(iso + 'T12:00:00Z');
const fmt = (o) => { const f = new Intl.DateTimeFormat('pt-BR', { ...o, timeZone: 'UTC' }); return (iso) => f.format(utc(iso)); };
const curto = fmt({ day: 'numeric', month: 'short' }), nomeDia = fmt({ weekday: 'long' }), mesAno = fmt({ month: 'long', year: 'numeric' }), porExtenso = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const mai = (s) => s[0].toUpperCase() + s.slice(1);
const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hora = (h) => h.replace(/^0/, '').replace(':00', 'h').replace(':', 'h');
const REPETE = { diaria: 'todo dia', semanal: 'toda semana', mensal: 'todo mês', anual: 'todo ano' };
const quando = (iso) => { const h = hoje(); return iso === h ? 'hoje' : iso === somaDias(h, 1) ? 'amanhã' : iso === somaDias(h, -1) ? 'ontem' : curto(iso); };

let itens = [], aba = 'semana', filtro = '', base = hoje(), diaMes = hoje(), ultimos = [], editando = null;
try { const a = localStorage.getItem('desafoga-aba'); if (['semana', 'mes', 'setores'].includes(a)) aba = a; } catch { /* sem armazenamento */ }

const ordem = (a, b) => !!a.feitoEm - !!b.feitoEm || (a.data ?? '9').localeCompare(b.data ?? '9') || (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.id - b.id;
const visiveis = () => itens.filter((i) => !filtro || i.setor === filtro).sort(ordem);
const doDia = (l, d) => l.filter((i) => i.data === d);

function linha(i, comData, semSetor) {
  const s = setorDe(i.setor);
  const meta = [i.hora && `<span>${hora(i.hora)}</span>`, comData && i.data && `<span>${esc(quando(i.data))}</span>`, i.valor !== null && `<span>${reais(i.valor)}</span>`, i.repete && `<span>${REPETE[i.repete]}</span>`].filter(Boolean).join('');
  return `<div class="item${i.feitoEm ? ' feito' : ''}"><input type="checkbox" data-feito="${i.id}" aria-label="${esc(i.titulo)}, feito"${i.feitoEm ? ' checked' : ''}><button type="button" data-edita="${i.id}"><b>${esc(i.titulo)}</b><span class="meta">${semSetor ? '' : `<span title="${s.nome}" style="display:flex">${icone(i.setor)}</span>`}${meta}</span></button></div>`;
}

function desenha() {
  const h = hoje(), l = visiveis();
  document.querySelectorAll('#abas button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.aba === aba));
  const pend = {}; for (const i of itens) if (!i.feitoEm) pend[i.setor] = (pend[i.setor] ?? 0) + 1;
  const pos = $('filtros').scrollLeft;
  $('filtros').innerHTML = `<button type="button" data-filtro="" aria-pressed="${!filtro}">Tudo</button>` + SETORES.map((s) => `<button type="button" data-filtro="${s.id}" aria-pressed="${filtro === s.id}">${icone(s.id)}${s.nome}${pend[s.id] ? ` <span>${pend[s.id]}</span>` : ''}</button>`).join('');
  $('filtros').scrollLeft = pos;

  const nav = (t, atual) => `<button type="button" class="seta" data-anda="-1" aria-label="Anterior">‹</button><h2>${esc(t)}</h2><button type="button" class="seta" data-anda="1" aria-label="Próximo">›</button>${atual ? '' : '<button type="button" data-anda="0">Hoje</button>'}`;
  const atrasados = l.filter((i) => !i.feitoEm && i.data && i.data < h), semData = l.filter((i) => !i.data && !i.feitoEm);
  const blocoAtraso = atrasados.length ? `<section class="atraso bloco"><h2>Ficou para trás</h2><div class="lista">${atrasados.map((i) => linha(i, true)).join('')}</div></section>` : '';
  const blocoSem = semData.length ? `<section class="bloco"><h2>Sem dia marcado</h2><div class="lista">${semData.map((i) => linha(i)).join('')}</div></section>` : '';
  let html = '';

  if (aba === 'semana') {
    const ini = somaDias(base, -diaDaSemana(base)), dias = [...Array(7)].map((_, k) => somaDias(ini, k));
    $('periodo').innerHTML = nav(`${curto(dias[0])} a ${curto(dias[6])}`, dias.includes(h));
    const pagar = l.filter((i) => !i.feitoEm && i.valor && i.setor === 'contas' && i.data >= dias[0] && i.data <= dias[6]).reduce((t, i) => t + i.valor, 0);
    html = (dias.includes(h) ? blocoAtraso : '')
      + (pagar ? `<p class="total">Contas a pagar nesta semana: <b>${reais(pagar)}</b></p>` : '')
      + `<div class="semana">${dias.map((d) => { const x = doDia(l, d); return `<section class="dia${d === h ? ' hoje' : ''}"><header><span><strong>${Number(d.slice(8))}</strong>${esc(d === h ? 'hoje' : nomeDia(d).replace('-feira', ''))}</span><button type="button" class="mais" data-novo="${d}" aria-label="Adicionar em ${esc(porExtenso(d))}">+</button></header>${x.map((i) => linha(i)).join('')}</section>`; }).join('')}</div>` + blocoSem;
  } else if (aba === 'mes') {
    const prim = base.slice(0, 8) + '01', ini = somaDias(prim, -diaDaSemana(prim));
    const fim = somaDias(somaMeses(prim, 1), -1), celulas = Math.ceil((diaDaSemana(prim) + Number(fim.slice(8))) / 7) * 7;
    $('periodo').innerHTML = nav(mai(mesAno(prim)), prim.slice(0, 7) === h.slice(0, 7));
    const cel = (d) => {
      const x = doDia(l, d);
      return `<button type="button" data-dia="${d}" aria-pressed="${d === diaMes}" class="${d.slice(0, 7) !== prim.slice(0, 7) ? 'fora' : ''} ${d === h ? 'hj' : ''}" aria-label="${esc(porExtenso(d))}, ${x.length} ${x.length === 1 ? 'item' : 'itens'}"><span>${Number(d.slice(8))}</span><span class="pontos">${x.filter((i) => !i.feitoEm).slice(0, 5).map((i) => `<i style="background:${setorDe(i.setor).cor}"></i>`).join('')}</span><span class="tit">${x.slice(0, 3).map((i) => `<span class="${i.feitoEm ? 'ok' : ''}"><i style="background:${setorDe(i.setor).cor}"></i><em>${esc(i.titulo)}</em></span>`).join('')}${x.length > 3 ? `<span>mais ${x.length - 3}</span>` : ''}</span></button>`;
    };
    const sel = doDia(l, diaMes);
    html = `<div class="mes">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map((d) => `<div class="ds">${d}</div>`).join('')}${[...Array(celulas)].map((_, k) => cel(somaDias(ini, k))).join('')}</div>
      <section class="bloco"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2>${esc(mai(porExtenso(diaMes)))}</h2><button type="button" data-novo="${diaMes}">+ Adicionar</button></div>${sel.length ? `<div class="lista">${sel.map((i) => linha(i)).join('')}</div>` : '<p class="vazio">Nada marcado neste dia.</p>'}</section>`;
  } else {
    $('periodo').innerHTML = '<button type="button" data-novo="">+ Adicionar</button>';
    const limite = somaDias(h, -7);
    const s = SETORES.map((s) => ({ s, x: l.filter((i) => i.setor === s.id && (!i.feitoEm || i.feitoEm >= limite)) })).filter((g) => g.x.length);
    html = s.length ? `<div class="setores">${s.map(({ s, x }) => `<section class="setor"><h3>${icone(s.id)}${s.nome}<small>${x.filter((i) => !i.feitoEm).length} a fazer</small></h3>${x.map((i) => linha(i, true, true)).join('')}</section>`).join('')}</div>` : '';
  }
  if (!itens.length) html = '<p class="aviso">Sua semana ainda está vazia. Escreva ali em cima tudo o que está na cabeça, do jeito que vier, e toque em Organizar para mim.</p>' + html;
  else if (!html) html = '<p class="vazio">Nada neste setor por enquanto.</p>';
  $('conteudo').innerHTML = html;
}

function mostraResultado() {
  const r = $('resultado'), l = ultimos.map((id) => itens.find((i) => i.id === id)).filter(Boolean);
  r.hidden = !l.length;
  if (!l.length) return;
  r.innerHTML = `<div class="cab"><h2>${l.length === 1 ? 'Coloquei 1 item no lugar' : `Coloquei ${l.length} itens no lugar`}</h2><span><button type="button" data-res="desfaz">Desfazer</button><button type="button" data-res="fecha">Fechar</button></span></div>
    ${r.dataset.modo === 'simples' ? '<p>Desta vez organizei sem a IA, de um jeito mais simples. Dê uma conferida.</p>' : ''}
    <ul>${l.map((i) => `<li><button type="button" data-edita="${i.id}"><span>${icone(i.setor)}<span>${esc(i.titulo)}</span><small>${i.data ? esc(quando(i.data)) + (i.hora ? ', ' + hora(i.hora) : '') : 'sem dia'}</small></span></button></li>`).join('')}</ul>`;
}
const atualiza = () => { desenha(); mostraResultado(); };

let relogio;
function recado(texto, desfaz) {
  clearTimeout(relogio);
  const r = $('recado'); r.innerHTML = `<span>${esc(texto)}</span>${desfaz ? '<button type="button">Desfazer</button>' : '<span style="width:10px"></span>'}`; r.hidden = false;
  if (desfaz) r.querySelector('button').onclick = () => { r.hidden = true; tenta(desfaz); };
  relogio = setTimeout(() => { r.hidden = true; }, 6000);
}
async function tenta(fn) { try { return await fn(); } catch (e) { recado(e.message); atualiza(); return null; } }
const troca = (i) => { itens = itens.map((x) => (x.id === i.id ? i : x)); };
const tira = (id) => { itens = itens.filter((x) => x.id !== id); };

$('despejo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const texto = $('texto').value.trim();
  if (!texto) { $('texto').focus(); return; }
  const b = $('organizar'); b.disabled = true; $('texto').readOnly = true; $('estado').textContent = 'Separando tudo…';
  try {
    const r = await api.organizar(texto, hoje());
    if (!r.itens.length) { $('estado').textContent = 'Não achei nada para anotar. Tente escrever o que precisa fazer.'; return; }
    itens.push(...r.itens); ultimos = r.itens.map((i) => i.id); $('resultado').dataset.modo = r.modo;
    $('texto').value = ''; $('estado').textContent = ''; filtro = ''; guardaRascunho();
    atualiza();
  } catch (err) { $('estado').textContent = err.message; } finally { b.disabled = false; $('texto').readOnly = false; }
});
const guardaRascunho = () => { try { localStorage.setItem('desafoga-rascunho', demo ? '' : $('texto').value); } catch { /* sem armazenamento */ } };
$('texto').addEventListener('input', guardaRascunho);

document.addEventListener('change', (e) => {
  const id = Number(e.target.dataset?.feito); if (!id) return;
  const feito = e.target.checked;
  tenta(async () => {
    const r = await api.feito(id, feito, hoje());
    troca(r.item); if (r.novo) itens.push(r.novo); if (r.tirado) tira(r.tirado);
    atualiza();
    document.querySelector(`[data-feito="${id}"]`)?.focus({ preventScroll: true });
    if (r.novo) recado(`Feito! O próximo ficou para ${curto(r.novo.data).replace(/\.$/, '')}.`);
  });
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.aba) { aba = d.aba; try { localStorage.setItem('desafoga-aba', aba); } catch { /* sem armazenamento */ } desenha(); }
  else if ('filtro' in d) { filtro = d.filtro; desenha(); }
  else if (d.anda) { const n = Number(d.anda); base = !n ? hoje() : aba === 'mes' ? somaMeses(base.slice(0, 8) + '01', n) : somaDias(base, 7 * n); if (aba === 'mes') diaMes = !n || base.slice(0, 7) === hoje().slice(0, 7) ? hoje() : base; desenha(); }
  else if (d.dia) { diaMes = d.dia; desenha(); document.querySelector(`[data-dia="${d.dia}"]`)?.focus({ preventScroll: true }); }
  else if (d.edita) abre(itens.find((i) => i.id === Number(d.edita)));
  else if ('novo' in d) abre({ titulo: '', setor: filtro || 'compromissos', data: d.novo || null, hora: null, valor: null, nota: '', repete: '' });
  else if (d.res === 'fecha') { ultimos = []; atualiza(); }
  else if (d.res === 'desfaz') tenta(async () => { for (const id of [...ultimos]) { await api.apaga(id); tira(id); ultimos = ultimos.filter((x) => x !== id); } atualiza(); });
});

function abre(i) {
  if (!i) return;
  editando = i.id ?? null;
  $('ed-t').textContent = editando ? 'Editar' : 'Adicionar';
  $('ed-apagar').hidden = !editando; $('ed-erro').textContent = '';
  for (const c of ['titulo', 'setor', 'data', 'hora', 'nota', 'repete']) $('ed-' + c).value = i[c] ?? '';
  $('ed-valor').value = i.valor === null ? '' : i.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
  $('editor').showModal();
}
$('ed-setor').innerHTML = SETORES.map((s) => `<option value="${s.id}">${s.nome}</option>`).join('');
$('ed-fechar').onclick = () => $('editor').close();
$('ed-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = {};
  for (const c of ['titulo', 'setor', 'data', 'hora', 'nota', 'repete']) v[c] = $('ed-' + c).value;
  let t = $('ed-valor').value.replace(/[R$\s]/g, '');
  if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  if (t && !/^\d+(\.\d+)?$/.test(t)) { $('ed-erro').textContent = 'Confira o valor. Exemplo: 120,50'; return; }
  if ((v.hora || v.repete) && !v.data) { $('ed-erro').textContent = 'Escolha um dia para usar hora ou repetição.'; return; }
  try {
    const i = { ...v, valor: t || null };
    if (editando) troca(await api.muda(editando, i)); else itens.push(await api.cria(i));
    $('editor').close(); atualiza();
  } catch (err) { $('ed-erro').textContent = err.message; }
});
$('ed-apagar').onclick = () => tenta(async () => {
  const i = itens.find((x) => x.id === editando); $('editor').close();
  await api.apaga(i.id); tira(i.id); atualiza();
  recado('Item apagado.', async () => { const n = await api.cria(i); itens.push(i.feitoEm ? (await api.feito(n.id, true, i.feitoEm)).item : n); atualiza(); });
});

$('conta').onclick = () => { $('dc-erro').textContent = ''; $('dc-senha').value = ''; $('dconta').showModal(); };
$('dc-fechar').onclick = () => $('dconta').close();
$('dc-form').addEventListener('submit', (e) => e.preventDefault());
$('dc-sair').onclick = () => tenta(async () => { try { localStorage.removeItem('desafoga-rascunho'); } catch { /* sem armazenamento */ } await api.sair(); location.href = '/entrar'; });
$('dc-apagar').onclick = async () => { try { await api.apagaConta($('dc-senha').value); location.href = '/'; } catch (e) { $('dc-erro').textContent = e.message; } };

async function carrega() { itens = await api.itens(); atualiza(); }
async function comeca() {
  if (demo) {
    $('conta').hidden = true;
    $('estado').textContent = 'Demonstração com itens de exemplo e um organizador mais simples, sem a IA. Nada fica salvo.';
    $('texto').value = 'ah consulta médica dia doze às 15h, comprar giló na quinta e pagar a conta de água dia 5 de 120 reais';
  } else {
    try { $('texto').value = localStorage.getItem('desafoga-rascunho') ?? ''; } catch { /* sem armazenamento */ }
    const eu = await api.eu();
    $('dc-quem').textContent = [eu.nome, eu.email].filter(Boolean).join(', ');
    $('dc-admin').hidden = !eu.admin; $('dc-zona').hidden = eu.admin;
  }
  await carrega();
}
tenta(comeca);
window.desafogaAbriu = true;
// Celular e computador abertos ao mesmo tempo: busca o que mudou ao voltar para a tela.
let dia = hoje();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || $('editor').hasAttribute('open')) return;
  if (dia !== hoje()) { dia = base = diaMes = hoje(); }
  if (demo) desenha(); else carrega().catch(() => {});
});
