// Сборка в формате Vercel Build Output API (.vercel/output):
//   static/      — приложение (src/app.html + контент) и файлы из assets/
//   functions/   — серверная часть из server/, одна и та же для всех /api/* маршрутов
const fs = require('fs'), path = require('path'), d = __dirname;
const L = JSON.parse(fs.readFileSync(d + '/src/lessons.json', 'utf8'));
const Q = JSON.parse(fs.readFileSync(d + '/src/quests.json', 'utf8'));
L.forEach(x => { if (x.q.length !== 3 || x.q.some(q => q[1].length !== 3)) throw new Error('bad lesson ' + x.t); });
const code = fs.readFileSync(d + '/src/app.js', 'utf8')
  .replace('/*__LESSONS__*/[]', () => JSON.stringify(L)).replace('/*__QUESTS__*/{}', () => JSON.stringify(Q));
if (code.includes('__LESSONS__') || code.includes('__QUESTS__')) throw new Error('placeholder left');
const app = fs.readFileSync(d + '/src/shell.html', 'utf8');   // публичная страница: без кода приложения
if (app.includes('const QUIZ') || app.includes('LESSONS')) throw new Error('app code leaked into shell');

const out = d + '/.vercel/output';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out + '/static', { recursive: true });
fs.writeFileSync(out + '/static/index.html', app);
for (const f of fs.readdirSync(d + '/assets')) fs.copyFileSync(d + '/assets/' + f, out + '/static/' + f);

const ROUTES = ['bot', 'me', 'app', 'admin', 'sync', 'invoice', 'cron', 'setup', 'info'];
for (const r of ROUTES) {
  const fn = `${out}/functions/api/${r}.func`;
  fs.mkdirSync(fn, { recursive: true });
  for (const f of fs.readdirSync(d + '/server')) fs.copyFileSync(path.join(d, 'server', f), path.join(fn, f));
  fs.writeFileSync(fn + '/app.bundle.js', code);   // код приложения лежит только на сервере
  fs.writeFileSync(fn + '/.vc-config.json', JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.js', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 60 }));
}
fs.writeFileSync(out + '/config.json', JSON.stringify({
  version: 3,
  routes: [
    { src: '^/(index\\.html)?$', headers: { 'Cache-Control': 'no-cache' }, continue: true },
    { handle: 'filesystem' },
  ],
}, null, 1));
// копия для локального просмотра
fs.mkdirSync(d + '/public', { recursive: true });
fs.writeFileSync(d + '/public/index.html', app);
fs.writeFileSync(d + '/public/app.bundle.js', code);
fs.writeFileSync(d + '/server/app.bundle.js', code);
console.log('built', L.length, 'lessons; shell', app.length, 'chars; app', code.length, 'chars;', ROUTES.length, 'functions');
