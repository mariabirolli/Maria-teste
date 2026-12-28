// Prepara o site para celulares antigos: lê public/ e grava dist/, com o
// JavaScript e o CSS convertidos para o que esses navegadores entendem.
import { build } from 'esbuild';
import { transform } from 'lightningcss';
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const de = fileURLToPath(new URL('../public/', import.meta.url)), para = fileURLToPath(new URL('../dist/', import.meta.url));
const versao = (a, b = 0) => (a << 16) | (b << 8);
const targets = { ios_saf: versao(11, 3), safari: versao(11, 1), chrome: versao(64), android: versao(64), samsung: versao(8), firefox: versao(60) };
const css = (nome, texto) => transform({ filename: nome, code: Buffer.from(texto), targets }).code.toString();

rmSync(para, { recursive: true, force: true });
cpSync(de, para, { recursive: true });
await build({
  entryPoints: ['app.js', 'entrar.js', 'admin.js'].map((f) => de + f),
  outdir: para, allowOverwrite: true, bundle: true, format: 'iife', target: ['es2015'], charset: 'utf8', logLevel: 'warning',
});
rmSync(para + 'api.js'); rmSync(para + 'organizar.js');
writeFileSync(para + 'estilo.css', css('estilo.css', readFileSync(de + 'estilo.css', 'utf8')));
for (const f of readdirSync(de).filter((n) => n.endsWith('.html'))) {
  writeFileSync(para + f, readFileSync(de + f, 'utf8')
    .replace('<script type="module"', '<script defer')
    .replace(/<style>([\s\S]*?)<\/style>/, (_, c) => `<style>${css(f, c)}</style>`));
}
