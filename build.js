// Собирает public/index.html из src/app.html + src/lessons.json + src/quests.json
const fs = require('fs'), d = __dirname;
const L = JSON.parse(fs.readFileSync(d + '/src/lessons.json', 'utf8'));
const Q = JSON.parse(fs.readFileSync(d + '/src/quests.json', 'utf8'));
L.forEach(x => { if (x.q.length !== 3 || x.q.some(q => q[1].length !== 3)) throw new Error('bad lesson ' + x.t); });
let app = fs.readFileSync(d + '/src/app.html', 'utf8')
  .replace('/*__LESSONS__*/[]', () => JSON.stringify(L)).replace('/*__QUESTS__*/{}', () => JSON.stringify(Q));
if (app.includes('__LESSONS__') || app.includes('__QUESTS__')) throw new Error('placeholder left');
fs.mkdirSync(d + '/public', { recursive: true });
fs.writeFileSync(d + '/public/index.html', app);
console.log('built', L.length, 'lessons,', app.length, 'chars');
