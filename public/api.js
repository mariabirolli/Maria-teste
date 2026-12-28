import { limpaItem, organizaSemIA, proximaData, somaDias } from './organizar.js';

async function pede(metodo, rota, corpo) {
  let r;
  try {
    r = await fetch('/api' + rota, { method: metodo, headers: { 'content-type': 'application/json' }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}) });
  } catch { throw new Error('Sem conexão. Confira a internet e tente de novo.'); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { location.href = '/entrar'; throw new Error('Entre de novo para continuar.'); }
  if (!r.ok) throw new Error(d.erro || 'Algo deu errado. Tente de novo.');
  return d;
}
const servidor = {
  eu: () => pede('GET', '/eu'),
  itens: () => pede('GET', '/itens'),
  organizar: (texto, hoje) => pede('POST', '/organizar', { texto, hoje }),
  cria: (i) => pede('POST', '/itens', i),
  muda: (id, i) => pede('PUT', '/itens/' + id, i),
  feito: (id, feito, hoje) => pede('POST', `/itens/${id}/feito`, { feito, hoje }),
  apaga: (id) => pede('DELETE', '/itens/' + id),
  sair: () => pede('POST', '/sair'),
  apagaConta: (senha) => pede('DELETE', '/conta', { senha }),
};

// Demonstração: tudo na memória da página, sem servidor e sem IA.
function demonstracao(hoje) {
  let n = 0; const todos = [];
  const poe = (i, extra) => { const x = { id: ++n, feitoEm: null, ...limpaItem(i), ...extra }; x.dia ??= x.data ? Number(x.data.slice(8)) : null; todos.push(x); return { ...x }; };
  const d = (k) => somaDias(hoje, k);
  [['Pagar a conta de luz', 'contas', d(-1), null, 142.9, 'mensal'], ['Consulta com a dermatologista', 'saude', d(1), '15:00'], ['Comprar giló, arroz e café', 'mercado', hoje],
    ['Banho e tosa do Thor', 'pets', d(3), '10:30', 80], ['Reunião da escola', 'familia', d(2), '18:00'], ['Pagar a internet', 'contas', d(2), null, 99.9, 'mensal'], ['Fazer a unha', 'beleza', d(4), '14:00'],
    ['Trocar a lâmpada da cozinha', 'casa', null], ['Aniversário da Júlia', 'compromissos', d(5), '19:00', null, 'anual'], ['Enviar o relatório', 'trabalho', d(1), '11:00']]
    .forEach(([titulo, setor, data, hora, valor, repete]) => poe({ titulo, setor, data, hora, valor, repete }));
  const acha = (id) => todos.find((x) => x.id === id);
  return {
    demo: true,
    eu: async () => ({ nome: '', email: 'Demonstração', admin: false }),
    itens: async () => todos.map((x) => ({ ...x })),
    organizar: async (t, h) => ({ modo: 'demo', itens: organizaSemIA(t, h).map((i) => poe(i)) }),
    cria: async (i) => poe(i),
    muda: async (id, i) => { const x = acha(id), l = limpaItem(i); if (!l) throw new Error('Dê um nome para o item.'); if (l.data !== x.data) x.dia = l.data ? Number(l.data.slice(8)) : null; return { ...Object.assign(x, l) }; },
    feito: async (id, feito, h) => {
      const x = acha(id); let novo = null, tirado = null; x.feitoEm = feito ? h : null;
      const f = todos.find((y) => y.de === id);
      if (feito && x.repete && !f) novo = poe({ ...x, data: proximaData(x.data, x.repete, x.dia, h) }, { de: id, dia: x.dia });
      if (!feito && f && !f.feitoEm) { todos.splice(todos.indexOf(f), 1); tirado = f.id; }
      return { item: { ...x }, novo, tirado };
    },
    apaga: async (id) => { const i = todos.findIndex((x) => x.id === id); if (i >= 0) todos.splice(i, 1); },
  };
}
export const criaApi = (demo, hoje) => (demo ? demonstracao(hoje) : servidor);
