import test from 'node:test';
import assert from 'node:assert/strict';
import { organizaSemIA, proximaData, limpaItem } from '../public/organizar.js';

const HOJE = '2026-12-28'; // segunda-feira
const org = (t) => organizaSemIA(t, HOJE);
const um = (t) => { const r = org(t); assert.equal(r.length, 1, JSON.stringify(r)); return r[0]; };
const confere = (t, esperado) => { const r = um(t); for (const k in esperado) assert.equal(r[k], esperado[k], `${t} → ${k}: ${JSON.stringify(r)}`); };

test('o exemplo da Maria, tudo de qualquer jeito', () => {
  const r = org('ah consulta médica dia doze às 15h e comprar giló dia 30 e pagar a conta de água dia 5 de 120 reais');
  assert.deepEqual(r.map((i) => [i.titulo, i.setor, i.data, i.hora, i.valor]), [
    ['Consulta médica', 'saude', '2027-01-12', '15:00', null],
    ['Comprar giló', 'mercado', '2026-12-30', null, null],
    ['Pagar a conta de água', 'contas', '2027-01-05', null, 120],
  ]);
});
test('lista de compras continua sendo um item só', () => {
  confere('comprar arroz, feijão e açúcar amanhã', { titulo: 'Comprar arroz, feijão e açúcar', data: '2026-12-29', setor: 'mercado' });
});
test('datas', () => {
  confere('dentista hoje', { data: HOJE });
  confere('dentista depois de amanhã', { data: '2026-12-30' });
  confere('dentista na sexta', { data: '2027-01-01', titulo: 'Dentista' });
  confere('dentista segunda que vem', { data: '2027-01-04' });
  confere('dentista 15/02', { data: '2027-02-15' });
  confere('dentista dia 3 de março', { data: '2027-03-03' });
  confere('dentista dia vinte e cinco', { data: '2027-01-25' });
  confere('dentista daqui a 3 dias', { data: '2026-12-31' });
  confere('pegar a segunda via da conta', { data: null });
  confere('levar o carro no dia 31', { data: '2026-12-31', titulo: 'Levar o carro' });
  confere('dentista 31/02', { data: null });
});
test('horas', () => {
  confere('reunião amanhã às 3 da tarde', { hora: '15:00', titulo: 'Reunião' });
  confere('reunião amanhã às 9:30', { hora: '09:30' });
  confere('reunião amanhã 14h30', { hora: '14:30' });
  confere('reunião amanhã às sete e meia da noite', { hora: '19:30' });
  confere('almoço ao meio-dia', { hora: '12:00', data: HOJE });
  confere('pagar as 3 contas', { hora: null, data: null });
});
test('valores', () => {
  confere('pagar aluguel R$ 1.250,50 dia 5', { valor: 1250.5, titulo: 'Pagar aluguel' });
  confere('pagar luz R$ 89.90 amanhã', { valor: 89.9 });
});
test('repetição', () => {
  confere('pagar internet todo dia 10', { repete: 'mensal', data: '2027-01-10', titulo: 'Pagar internet' });
  confere('terapia toda quarta às 18h', { repete: 'semanal', data: '2026-12-30', hora: '18:00' });
  confere('tomar remédio todo dia às 8h', { repete: 'diaria', data: HOJE, setor: 'saude' });
  assert.equal(proximaData('2027-01-31', 'mensal', 31, HOJE), '2027-02-28');
  assert.equal(proximaData('2027-02-28', 'mensal', 31, HOJE), '2027-03-31');
  assert.equal(proximaData('2026-12-01', 'semanal', 1, HOJE), '2026-12-29');
  assert.equal(proximaData('2026-10-10', 'mensal', 10, HOJE), '2026-11-10');
});
test('setores e linhas separadas', () => {
  const r = org('banho e tosa do Thor sábado\nveterinário dia 8\nfazer a unha quinta\nreunião da escola do meu filho\nlavar roupa');
  assert.deepEqual(r.map((i) => i.setor), ['pets', 'pets', 'beleza', 'familia', 'casa']);
  assert.equal(r[0].titulo, 'Banho e tosa do Thor');
});
test('limpaItem recusa dados estranhos', () => {
  assert.equal(limpaItem({ titulo: '  ' }), null);
  assert.deepEqual(limpaItem({ titulo: 'x', setor: 'zzz', data: '2026-02-30', hora: '10:00', valor: 'a', repete: 'mensal' }),
    { titulo: 'x', setor: 'outros', data: null, hora: null, valor: null, nota: '', repete: '' });
});
test('texto sem sentido não trava', () => {
  assert.deepEqual(org('... ,,, \n'), []);
  const t = Date.now(); org('e a o de do '.repeat(400)); org('a'.repeat(5000)); assert.ok(Date.now() - t < 2000);
});
