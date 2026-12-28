import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const arquivo = process.env.DB_PATH || 'data/desafoga.db';
if (arquivo !== ':memory:') mkdirSync(dirname(arquivo), { recursive: true });
export const db = new DatabaseSync(arquivo);
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS usuarias (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, nome TEXT NOT NULL DEFAULT '',
  senha TEXT, ativa INTEGER NOT NULL DEFAULT 1, admin INTEGER NOT NULL DEFAULT 0,
  origem TEXT NOT NULL DEFAULT 'manual', criada_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS convites (
  hash TEXT PRIMARY KEY, usuaria_id INTEGER NOT NULL REFERENCES usuarias(id) ON DELETE CASCADE, expira INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessoes (
  hash TEXT PRIMARY KEY, usuaria_id INTEGER NOT NULL REFERENCES usuarias(id) ON DELETE CASCADE, expira INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS itens (
  id INTEGER PRIMARY KEY, usuaria_id INTEGER NOT NULL REFERENCES usuarias(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL, setor TEXT NOT NULL, data TEXT, hora TEXT, valor REAL, nota TEXT NOT NULL DEFAULT '',
  repete TEXT NOT NULL DEFAULT '', repete_dia INTEGER, feito_em TEXT, veio_de INTEGER);
CREATE INDEX IF NOT EXISTS itens_usuaria ON itens(usuaria_id);
CREATE TABLE IF NOT EXISTS uso_ia (
  usuaria_id INTEGER NOT NULL REFERENCES usuarias(id) ON DELETE CASCADE, dia TEXT NOT NULL, vezes INTEGER NOT NULL,
  PRIMARY KEY (usuaria_id, dia));
`);

const cache = new Map();
export const sql = (texto) => {
  if (!cache.has(texto)) cache.set(texto, db.prepare(texto));
  return cache.get(texto);
};
export function transacao(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

const DIA = 86400_000;
const hash = (t) => createHash('sha256').update(String(t)).digest('hex');
const scryptP = promisify(scrypt);

export async function criaHashSenha(senha) {
  const sal = randomBytes(16);
  return `${sal.toString('hex')}:${(await scryptP(senha, sal, 64)).toString('hex')}`;
}
const FALSO = await criaHashSenha(randomBytes(16).toString('hex'));
export async function confereSenha(senha, guardada) {
  // Sem conta, calcula do mesmo jeito: o tempo de resposta não revela quem é cliente.
  const [sal, h] = (guardada || FALSO).split(':');
  const ok = timingSafeEqual(Buffer.from(h, 'hex'), await scryptP(senha, Buffer.from(sal, 'hex'), 64));
  return ok && !!guardada;
}

export function criaSessao(id) {
  const t = randomBytes(32).toString('base64url');
  sql('DELETE FROM sessoes WHERE expira < ?').run(Date.now());
  sql('INSERT INTO sessoes VALUES (?,?,?)').run(hash(t), id, Date.now() + 60 * DIA);
  return t;
}
export const leSessao = (t) => t && sql(`SELECT u.* FROM sessoes s JOIN usuarias u ON u.id = s.usuaria_id
  WHERE s.hash = ? AND s.expira > ? AND u.ativa = 1`).get(hash(t), Date.now());
export const apagaSessao = (t) => sql('DELETE FROM sessoes WHERE hash = ?').run(hash(t));

// Link de primeiro acesso ou de senha nova. Vale 7 dias; usar um apaga todos.
export function criaConvite(id) {
  const t = randomBytes(32).toString('base64url');
  sql('DELETE FROM convites WHERE expira < ?').run(Date.now());
  sql('INSERT INTO convites VALUES (?,?,?)').run(hash(t), id, Date.now() + 7 * DIA);
  return t;
}
export const leConvite = (t) => sql(`SELECT u.* FROM convites c JOIN usuarias u ON u.id = c.usuaria_id
  WHERE c.hash = ? AND c.expira > ? AND u.ativa = 1`).get(hash(t), Date.now());

export const limpaEmail = (e) => {
  const v = String(e ?? '').trim().toLowerCase();
  return v.length <= 200 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(v) ? v : null;
};
export const porEmail = (e) => sql('SELECT * FROM usuarias WHERE email = ?').get(e);

export function liberaAcesso(email, nome, origem) {
  sql(`INSERT INTO usuarias (email, nome, origem) VALUES (?,?,?)
    ON CONFLICT(email) DO UPDATE SET ativa = 1, nome = CASE WHEN nome = '' THEN excluded.nome ELSE nome END`)
    .run(email, String(nome ?? '').trim().slice(0, 100), origem);
  return porEmail(email);
}
export function bloqueiaAcesso(id) {
  // Os itens ficam guardados: se ela comprar de novo, encontra tudo como deixou.
  sql('UPDATE usuarias SET ativa = 0 WHERE id = ? AND admin = 0').run(id);
  sql('DELETE FROM sessoes WHERE usuaria_id = (SELECT id FROM usuarias WHERE id = ? AND ativa = 0)').run(id);
}
