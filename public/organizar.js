// Regras compartilhadas entre o servidor e o navegador: setores, datas,
// repetição e um organizador sem IA (usado na demonstração e como reserva
// quando a IA está fora do ar ou sem chave).

export const SETORES = [
  { id: 'contas', nome: 'Contas a pagar', cor: '#d6336c' },
  { id: 'mercado', nome: 'Mercado e compras', cor: '#e8710a' },
  { id: 'saude', nome: 'Saúde', cor: '#0b8f8f' },
  { id: 'compromissos', nome: 'Compromissos', cor: '#3b5bdb' },
  { id: 'casa', nome: 'Casa', cor: '#9c6b1e' },
  { id: 'familia', nome: 'Família e filhos', cor: '#c2255c' },
  { id: 'pets', nome: 'Pets', cor: '#7a4fd0' },
  { id: 'trabalho', nome: 'Trabalho e estudos', cor: '#1971a8' },
  { id: 'beleza', nome: 'Beleza e bem-estar', cor: '#c02fb0' },
  { id: 'outros', nome: 'Outros', cor: '#6b6470' },
];
export const REPETICOES = ['', 'diaria', 'semanal', 'mensal', 'anual'];

const p2 = (n) => String(n).padStart(2, '0');
const partes = (iso) => iso.split('-').map(Number);
const diasNoMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
const monta = (a, m, d) => `${a}-${p2(m)}-${p2(d)}`;

export function dataValida(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [a, m, d] = partes(iso);
  return a >= 2000 && a <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= diasNoMes(a, m);
}
export function somaDias(iso, n) {
  const [a, m, d] = partes(iso);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}
export function diaDaSemana(iso) {
  const [a, m, d] = partes(iso);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}
// Soma meses mantendo o dia combinado (31 vira 28 em fevereiro e volta a 31 em março).
export function somaMeses(iso, n, dia = partes(iso)[2]) {
  const [a, m] = partes(iso);
  const t = a * 12 + (m - 1) + n;
  const ano = Math.floor(t / 12), mes = (t % 12) + 1;
  return monta(ano, mes, Math.min(dia, diasNoMes(ano, mes)));
}

// Próxima data de algo que se repete. Rotinas diárias e semanais pulam o que já
// passou; contas mensais não, para que um mês atrasado não desapareça.
export function proximaData(data, repete, dia, hoje) {
  if (repete === 'mensal') return somaMeses(data, 1, dia);
  if (repete === 'anual') return somaMeses(data, 12, dia);
  const passo = repete === 'diaria' ? 1 : 7;
  let d = somaDias(data, passo);
  while (d < hoje) d = somaDias(d, passo);
  return d;
}

// Confere e limpa um item vindo da IA ou do navegador.
export function limpaItem(x) {
  const titulo = String(x?.titulo ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!titulo) return null;
  const data = dataValida(x.data) ? x.data : null;
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/.test(x.hora ?? '') ? x.hora : null;
  const v = x.valor === null || x.valor === undefined || x.valor === '' ? NaN : Number(x.valor);
  return {
    titulo,
    setor: SETORES.some((s) => s.id === x.setor) ? x.setor : 'outros',
    data,
    hora: data ? hora : null,
    valor: Number.isFinite(v) && v >= 0 && v < 1e9 ? Math.round(v * 100) / 100 : null,
    nota: String(x.nota ?? '').trim().slice(0, 1000),
    repete: data && REPETICOES.includes(x.repete) ? x.repete : '',
  };
}

/* ---------- organizador sem IA ---------- */

// Tira acentos sem mudar o comprimento, para recortar o texto original.
const norm = (s) => s.toLowerCase().replace(/[à-ÿ]/g, (c) => c.normalize('NFD')[0]);

const UNID = ['', 'um', 'dois', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
const NUMEROS = { primeiro: 1, uma: 1, duas: 2, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30 };
UNID.forEach((u, i) => { if (i) { NUMEROS[u] = i; NUMEROS['vinte e ' + u] = 20 + i; } });
NUMEROS['trinta e um'] = 31;
const N = '(\\d{1,2}|' + Object.keys(NUMEROS).sort((a, b) => b.length - a.length).join('|') + ')';
const num = (t) => (/^\d+$/.test(t) ? Number(t) : NUMEROS[t]);

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const DS = `(${SEMANA.join('|')})s?(?:[- ]feiras?)?(?!\\s+(?:via|parcela|dose|vez|opcao|etapa))`;
const PRE = '(?:\\b(?:no|na|nos|nas|em|para|pra|pro|ate|neste|nesta|nesse|nessa|este|esta|esse|essa|la|de|do|da|o|a|ao)\\s+)*';

const INICIO = 'comprar|pagar|ir|levar|buscar|marcar|ligar|fazer|agendar|mandar|enviar|entregar|limpar|lavar|arrumar|organizar|estudar|renovar|pegar|devolver|trocar|consertar|dar|passar|cortar|tomar|encontrar|visitar|retirar|resolver|responder|preparar|cancelar|assinar|imprimir|vacinar|abastecer|transferir|depositar|falar|terminar|escrever|treinar|regar|viajar|confirmar|lembrar|'
  + 'consulta|dentista|medic[oa]|exames?|reuniao|aniversario|festa|contas? d[aeo]|boleto|fatura|aluguel|veterinari[oa]|banho|vacina|manicure|unhas?|salao|cabeleireir[oa]|aula|prova|psicolog[oa]|terapia|fisioterapia|ginecologista|pediatra|dermatologista|tenho|preciso|academia';
const LIGA = '(?:(?:ai|depois|tambem|eu|e|o|a|os|as|meu|minha|uma?|ainda|que)\\s+)*';
const CORTE = new RegExp(`(?:\\s*,\\s*|\\s+)(?:e\\s+)?(?=${LIGA}(?:${INICIO})\\b)`, 'g');

function separa(texto) {
  const pedacos = [];
  for (const linha of texto.normalize('NFC').split(/[\n;]+|\.(?!\d)/)) {
    const n = norm(linha);
    let ini = 0;
    let m;
    CORTE.lastIndex = 0;
    // Sem matchAll nem lookbehind: iPhones antigos não entendem.
    while ((m = CORTE.exec(n))) {
      // Só um espaço não separa: "preciso ligar", "tenho dentista".
      if (!/,|\be\s/.test(m[0]) && !/^\s+(?:ai|depois|tambem)\b/.test(n.slice(m.index))) continue;
      pedacos.push(linha.slice(ini, m.index));
      ini = m.index + m[0].length;
    }
    pedacos.push(linha.slice(ini));
  }
  return pedacos.map((p) => p.trim()).filter((p) => /[a-zà-ÿ\d]/i.test(p));
}

const REGRAS = [
  ['contas', /\bpagar\b|\bpagamento\b|\bcontas? d[aeo]\b|\bboletos?\b|\bfatura\b|\baluguel\b|\bcondominio\b|\biptu\b|\bipva\b|\bmensalidade\b|\bparcela\b|\bimposto\b/],
  ['pets', /\bpets?\b|\bcachorr|\bcadela\b|\bgat[oa]s?\b|\bveterinari|\bracao\b|\btosa\b|\bpetshop\b|\bvermifugo\b/],
  ['mercado', /\bcomprar\b|\bcompras?\b|\bmercado\b|\bsupermercado\b|\bfeira\b|\bhortifruti\b|\bpadaria\b|\bacougue\b/],
  ['saude', /\bconsulta\b|\bdentista\b|\bmedic[oa]s?\b|\bexames?\b|\bvacina|\bremedios?\b|\bpsicolog|\bterapia\b|\bfisio|\bginecolog|\bpediatra\b|\bdermato|\bcardiolog|\bhospital\b|\bfarmacia\b|\bortodont|\boftalmo|\bnutricion/],
  ['familia', /\bfilh[oa]s?\b|\bescola\b|\bcreche\b|\bcriancas?\b|\bmae\b|\bpai\b|\bavo\b|\bsogr[oa]\b|\bbebe\b|\bnatacao\b/],
  ['trabalho', /\btrabalho\b|\breuniao\b|\bcliente|\brelatorio\b|\bprojeto\b|\bchefe\b|\bestudar\b|\bprova\b|\baula\b|\bcurso\b|\bfaculdade\b|\bapresentacao\b/],
  ['beleza', /\bunhas?\b|\bmanicure\b|\bcabelo\b|\bsalao\b|\bcabeleireir|\bdepila|\bsobrancelha|\bacademia\b|\btreinar\b|\btreino\b|\bpilates\b|\byoga\b|\bmassagem\b/],
  ['casa', /\blimpar\b|\blavar\b|\bfaxina|\barrumar\b|\bconsertar\b|\bencanador|\beletricista|\bplantas?\b|\bregar\b|\bcasa\b|\broupas?\b|\bgas\b/],
  ['compromissos', /\baniversario\b|\bfesta\b|\bcasamento\b|\bjantar\b|\balmoco\b|\bencontr|\bviagem\b|\bviajar\b|\bcinema\b|\bigreja\b|\bcartorio\b|\bbanco\b|\bbuscar\b|\blevar\b|\bvisitar\b|\bligar\b/],
];

function leItem(original, hoje) {
  let txt = original, n = norm(txt);
  const tira = (re) => {
    const m = re.exec(n);
    if (!m) return null;
    txt = txt.slice(0, m.index) + ' ' + txt.slice(m.index + m[0].length);
    n = norm(txt);
    return m;
  };
  const [ano, mes, diaHoje] = partes(hoje);
  let data = null, repete = '', hora = null, valor = null, m;

  if ((m = tira(/(?:\b(?:de|por|no valor de)\s+)?(?:r\$\s*(\d[\d.]*(?:,\d{1,2})?)|\b(\d[\d.]*(?:,\d{1,2})?)\s*(?:reais|conto)\b)/))) {
    let t = (m[1] ?? m[2]).replace(/\.$/, '');
    t = /,/.test(t) || /\.\d{3}/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
    valor = Number(t);
  }

  const proximoDia = (d) => {
    for (let i = 0; i < 13; i++) {
      const a = ano + Math.floor((mes - 1 + i) / 12), me = ((mes - 1 + i) % 12) + 1;
      if (d >= 1 && d <= diasNoMes(a, me) && (i > 0 || d >= diaHoje)) return monta(a, me, d);
    }
    return null;
  };
  const proximaSemana = (nome, pula) => {
    const falta = (SEMANA.indexOf(nome) - diaDaSemana(hoje) + 7) % 7;
    return somaDias(hoje, pula && falta === 0 ? 7 : falta);
  };
  const usa = (d) => { data ??= d && dataValida(d) ? d : null; };

  if ((m = tira(new RegExp(`${PRE}\\btodo\\s+dia\\s+${N}\\b`)))) { repete = 'mensal'; usa(proximoDia(num(m[1]))); }
  else if ((m = tira(new RegExp(`${PRE}\\btod[oa]s?\\s+(?:[oa]s\\s+)?${DS}\\b`)))) { repete = 'semanal'; usa(proximaSemana(m[1])); }
  else if (tira(/\b(?:todos os dias|todo dia|diariamente)\b/)) { repete = 'diaria'; }
  else if (tira(/\b(?:toda semana|semanalmente)\b/)) { repete = 'semanal'; }
  else if (tira(/\b(?:todo mes|mensalmente)\b/)) { repete = 'mensal'; }
  else if (tira(/\b(?:todo ano|anualmente)\b/)) { repete = 'anual'; }

  if ((m = tira(new RegExp(`${PRE}(?:\\bdia\\s+)?\\b(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?\\b`))) ) {
    const a = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : ano;
    let d = monta(a, Number(m[2]), Number(m[1]));
    if (!m[3] && d < hoje) d = monta(ano + 1, Number(m[2]), Number(m[1]));
    usa(d);
  }
  if ((m = tira(new RegExp(`${PRE}(?:\\bdia\\s+)?\\b${N}\\s+de\\s+(${MESES.join('|')})(?:\\s+de\\s+(\\d{4}))?\\b`)))) {
    const me = MESES.indexOf(m[2]) + 1;
    let d = monta(m[3] ? Number(m[3]) : ano, me, num(m[1]));
    if (!m[3] && d < hoje) d = monta(ano + 1, me, num(m[1]));
    usa(d);
  }
  if ((m = tira(new RegExp(`${PRE}\\bdia\\s+${N}\\s+do\\s+(?:mes que vem|proximo mes)\\b`)))) {
    const base = somaMeses(monta(ano, mes, 1), 1);
    usa(base.slice(0, 8) + p2(num(m[1])));
  }
  if ((m = tira(new RegExp(`${PRE}\\bdia\\s+${N}\\b`)))) usa(proximoDia(num(m[1])));
  if (tira(new RegExp(`${PRE}\\bdepois de amanha\\b`))) usa(somaDias(hoje, 2));
  if (tira(new RegExp(`${PRE}\\bamanha\\b`))) usa(somaDias(hoje, 1));
  if (tira(new RegExp(`${PRE}\\bhoje\\b`))) usa(hoje);
  if ((m = tira(new RegExp(`\\bdaqui\\s+(?:a\\s+)?${N}\\s+(dias?|semanas?)\\b`)))) usa(somaDias(hoje, num(m[1]) * (m[2][0] === 's' ? 7 : 1)));
  if ((m = tira(new RegExp(`${PRE}(\\bproxim[oa]\\s+)?\\b${DS}\\b(\\s+que vem)?`)))) usa(proximaSemana(m[2], m[1] || m[3]));
  if (tira(new RegExp(`${PRE}\\b(?:fim|final) do mes\\b`))) usa(monta(ano, mes, diasNoMes(ano, mes)));
  if (tira(new RegExp(`${PRE}\\b(?:semana que vem|proxima semana)\\b`))) usa(proximaSemana('segunda', true));
  if (tira(new RegExp(`${PRE}\\b(?:mes que vem|proximo mes)\\b`))) usa(somaMeses(monta(ano, mes, 1), 1));

  const PER = '(?:\\s+(?:da|de)\\s+(manha|tarde|noite|madrugada))?';
  const poeHora = (hTxt, min, per) => {
    let h = num(hTxt);
    const mi = min === 'meia' ? 30 : min ? num(min) : 0;
    if ((per === 'tarde' || per === 'noite') && h < 12) h += 12;
    // "às 3" quase nunca é de madrugada.
    else if (!per && h >= 1 && h <= 5 && !hTxt.startsWith('0')) h += 12;
    if (h <= 23 && mi <= 59) hora = `${p2(h)}:${p2(mi)}`;
  };
  if ((m = tira(/(?:\b(?:ao?|as|pelo)\s+)?\bmeio[- ]dia\b(\s+e\s+meia)?/))) hora = m[1] ? '12:30' : '12:00';
  else if (tira(/(?:\b(?:a|as)\s+)?\bmeia[- ]noite\b/)) hora = '00:00';
  else if ((m = tira(new RegExp(`(?:\\b(?:as|das|pelas|a partir das|umas)\\s+)*\\b(\\d{1,2})(?::(\\d{2})|\\s*h(?:oras?|rs?|s)?(?:\\s*(\\d{2}))?)\\b${PER}`)))) poeHora(m[1], m[2] ?? m[3], m[4]);
  else if ((m = tira(new RegExp(`\\b(?:as|pelas)\\s+${N}(?:\\s+e\\s+(meia|quinze|trinta|quarenta))?(?:\\s+horas)?${PER}(?=\\s*(?:$|[,.!]|(?:no|na|em|com|e|para|pra|do|da)\\b))`)))) poeHora(m[1], m[2] === 'quarenta' ? '40' : m[2], m[3]);
  if (!data && (hora || repete)) data = hoje;

  let titulo = txt.replace(/\s+/g, ' ').trim();
  const RUIDO = /^(?:ah+|ai|bom|tipo( assim)?|entao|eu|e|tenho( que| de)?|preciso( de)?|quero|lembrar de|lembrar que|nao (?:posso )?esquecer( de)?|tambem|depois|que|la)[\s,:]+/;
  const FIM = /[\s,:.!-]+$|\s+(?:no|na|em|de|do|da|as|a|o|para|pra|ate|e|dia|la|ne)$/;
  while (RUIDO.test(norm(titulo))) titulo = titulo.slice(RUIDO.exec(norm(titulo))[0].length);
  titulo = titulo.replace(/^[\s,:.-]+/, '');
  while (FIM.test(norm(titulo))) titulo = titulo.slice(0, FIM.exec(norm(titulo)).index);
  titulo = titulo.replace(/\s+,/g, ',');
  if (!titulo) return null;
  titulo = titulo[0].toUpperCase() + titulo.slice(1);

  const base = norm(titulo);
  const setor = REGRAS.find(([, re]) => re.test(base))?.[0] ?? (hora ? 'compromissos' : 'outros');
  return limpaItem({ titulo, setor, data, hora, valor, repete });
}

export function organizaSemIA(texto, hoje) {
  return separa(texto).map((p) => leItem(p, hoje)).filter(Boolean).slice(0, 60);
}
