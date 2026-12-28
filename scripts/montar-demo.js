// Junta a demonstração em um único arquivo HTML, que abre sem servidor: data/demo.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const le = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const fonte = (f) => 'data:font/woff2;base64,' + readFileSync(new URL('../public/fonts/' + f, import.meta.url)).toString('base64');
const js = ['organizar.js', 'api.js', 'app.js'].map((f) => le(f).replace(/^import .*\n/gm, '').replace(/^export /gm, '')).join('\n');
const css = le('estilo.css').replace(/url\(fonts\/([\w.]+)\)/g, (_, f) => `url(${fonte(f)})`);
const html = le('app.html')
  .replace('<html', '<html data-demo').replace(/<title>.*<\/title>/, () => '<title>Desafoga, demonstração</title>\n<meta name="claude:search" content="Demonstração de um organizador semanal em português. A pessoa escreve tudo de uma vez e a página separa em contas, compras, consultas e compromissos, com dia, hora e caixa para marcar. Tem visão de semana, calendário do mês e setores, em rosa e branco. Também: agenda, planner, lista de tarefas.">')
  .replace('<a class="marca" href="/">Desafoga</a>', '<span class="marca">Desafoga</span>')
  .replace(/<link rel="icon".*\n/, '').replace(/<script.*<\/script>\n/, '')
  .replace('<link rel="stylesheet" href="estilo.css">', () => `<style>${css}</style>`)
  .replace('</body>', () => `<script type="module">\n${js}</script>\n</body>`);
mkdirSync('data', { recursive: true });
writeFileSync('data/demo.html', html);
console.log('Pronto: data/demo.html');
