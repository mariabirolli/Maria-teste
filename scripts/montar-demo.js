// Junta a demonstração em um único arquivo HTML, que abre sem servidor: data/demo.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import './montar.js';
const le = (f) => readFileSync(new URL('../dist/' + f, import.meta.url), 'utf8');
const fonte = (f) => 'data:font/woff2;base64,' + readFileSync(new URL('../dist/fonts/' + f, import.meta.url)).toString('base64');
const css = le('estilo.css').replace(/url\("?fonts\/([\w.-]+)"?\)/g, (_, f) => `url(${fonte(f)})`);
const html = le('app.html')
  .replace('<html', '<html data-demo').replace(/<title>.*<\/title>/, () => '<title>Desafoga, demonstração</title>\n<meta name="claude:search" content="Demonstração de um organizador semanal em português. A pessoa escreve tudo de uma vez e a página separa em contas, compras, consultas e compromissos, com dia, hora e caixa para marcar. Tem visão de semana, calendário do mês e setores, em rosa e branco. Também: agenda, planner, lista de tarefas.">')
  .replace('<a class="marca" href="/">Desafoga</a>', '<span class="marca">Desafoga</span>')
  .replace(/<link rel="icon".*\n/, () => `<script>${le('antigo.js')}</script>\n`).replace(/<script defer.*<\/script>\n/, '')
  .replace('<link rel="stylesheet" href="estilo.css">', () => `<style>${css}</style>`)
  .replace('</body>', () => `<script>\nwindow.desafogaDemo = true;\n${le('app.js')}</script>\n</body>`);
mkdirSync('data', { recursive: true });
writeFileSync('data/demo.html', html);
// Cópia servida pelo GitHub Pages
mkdirSync('docs', { recursive: true });
writeFileSync('docs/index.html', html);
console.log('Pronto: data/demo.html');
