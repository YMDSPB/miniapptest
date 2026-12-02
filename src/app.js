const tg = window.Telegram && window.Telegram.WebApp;
const inTg = !!(tg && tg.initData);
const uid = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) || 'local';
const cs = inTg && tg.CloudStorage && tg.isVersionAtLeast && tg.isVersionAtLeast('6.9') ? tg.CloudStorage : null;
const $ = id => document.getElementById(id);

// тёмная тема с 15:00 до 06:00 по Москве (UTC+3), светлая — днём
function applyTheme(){
  const h = (new Date().getUTCHours() + 3) % 24, dark = h >= 15 || h < 6;
  document.documentElement.classList.toggle('dark', dark);
  const bg = dark ? '#000000' : '#f5f5f7';
  try { tg.setHeaderColor(bg); tg.setBackgroundColor(bg); tg.setBottomBarColor && tg.setBottomBarColor(bg); } catch(e){}
}
if (tg) { try { tg.ready(); tg.expand(); tg.onEvent('themeChanged', applyTheme); tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch(e){} }
applyTheme();
setInterval(applyTheme, 60000);

/* ================= content ================= */
const STATS = [{k:'str',n:'Сила'},{k:'end',n:'Выносливость'},{k:'int',n:'Интеллект'},{k:'dis',n:'Дисциплина'},{k:'cha',n:'Харизма'},{k:'spi',n:'Дух'},{k:'fin',n:'Финансы'}];
const SN = Object.fromEntries(STATS.map(s => [s.k, s.n]));
const DAYS = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const BR = {psy:'Психология', phi:'Философия', eco:'Экономика', mat:'Математика', phy:'Физика', bio:'Биология и здоровье', cs:'Компьютерные науки', his:'История', neu:'Нейронаука', biz:'Бизнес', rhe:'Риторика и переговоры', ast:'Астрономия', che:'Химия', geo:'География'};

const QUIZ = [
  ['str','Сколько раз отожмёшься подряд?',['Меньше 5','5–15','16–30','Больше 30']],
  ['str','Сколько раз подтянешься?',['Ни разу','1–4','5–10','Больше 10']],
  ['str','Силовых тренировок в неделю',['Не тренируюсь','Одна','2–3','4 и больше']],
  ['end','Сколько пробежишь без остановки?',['Меньше километра','1–3 км','3–7 км','Больше 7 км']],
  ['end','Сколько спишь в среднем?',['Меньше 5 часов','5–6 часов','6–7 часов','7 часов и больше']],
  ['end','Шагов в обычный день',['Меньше 3 000','3 000–6 000','6 000–10 000','Больше 10 000']],
  ['int','Книг за последний год',['Ни одной','1–3','4–10','Больше 10']],
  ['int','Сколько работаешь над сложной задачей, не отвлекаясь?',['Меньше 15 минут','15–30 минут','30–60 минут','Больше часа']],
  ['int','Как часто целенаправленно учишь новое?',['Почти никогда','Раз в месяц','Каждую неделю','Каждый день']],
  ['dis','Как встаёшь по будильнику?',['Переставляю много раз','Со второго-третьего','Обычно с первого','Всегда с первого']],
  ['dis','Сколько из запланированного на день делаешь?',['Меньше трети','Около половины','Большую часть','Почти всё']],
  ['dis','Экранное время в телефоне за день',['Больше 6 часов','4–6 часов','2–4 часа','Меньше 2 часов']],
  ['cha','Заговорить с незнакомым человеком',['Избегаю','Только если надо','Спокойно','Легко и с удовольствием']],
  ['cha','Выступить перед двадцатью людьми',['Откажусь','Смогу, но будет трясти','Нормально','Люблю это']],
  ['cha','Новых знакомств за последний месяц',['Ни одного','1–2','3–5','Больше 5']],
  ['spi','Когда всё идёт не по плану',['Срываюсь','Долго отхожу','Быстро беру себя в руки','Остаюсь спокоен']],
  ['spi','Медитация, дневник или молитва',['Никогда','Иногда','Несколько раз в неделю','Каждый день']],
  ['spi','Понимаешь, зачем делаешь то, что делаешь?',['Нет','Смутно','В целом да','Чётко']],
  ['fin','Ведёшь учёт расходов?',['Нет','Примерно, в голове','Иногда записываю','Записываю всё']],
  ['fin','На сколько хватит накоплений без дохода?',['Меньше месяца','1–2 месяца','3–6 месяцев','Больше полугода']],
  ['fin','Сколько откладываешь с дохода?',['Ничего','Меньше 5%','5–15%','Больше 15%']],
];

const PRESETS = [
  {id:'wake', n:'Подъём', k:'dis', t:'07:00', days:[0,1,2,3,4,5,6], on:true},
  {id:'gym',  n:'Тренировка', k:'str', t:null, days:[0,2,4], on:true},
  {id:'read', n:'20 страниц книги', k:'int', t:null, days:[0,1,2,3,4,5,6], on:false},
  {id:'water',n:'2 литра воды', k:'end', t:null, days:[0,1,2,3,4,5,6], on:false},
  {id:'med',  n:'Медитация, 10 минут', k:'spi', t:null, days:[0,1,2,3,4,5,6], on:false},
  {id:'sleep',n:'Отбой', k:'end', t:'23:00', days:[0,1,2,3,4,5,6], on:true},
];
const MEALS = {
  3:{n:['Завтрак','Обед','Ужин'], s:[.3,.4,.3], t:['08:00','13:00','19:00']},
  4:{n:['Завтрак','Обед','Перекус','Ужин'], s:[.25,.35,.15,.25], t:['08:00','12:30','16:00','19:30']},
  5:{n:['Завтрак','Перекус','Обед','Полдник','Ужин'], s:[.25,.1,.3,.1,.25], t:['08:00','11:00','14:00','17:00','20:00']},
};
const ACT = [['Сидячая работа',1.2],['1–2 тренировки',1.375],['3–4 тренировки',1.55],['5 и больше',1.725]];
const GOALS = {cut:'Похудеть', keep:'Держать вес', bulk:'Набрать массу'};
const CUR = ['$','сом','₽','₸','€'];
const CATS = [['Еда','Транспорт','Жильё','Здоровье','Развлечения','Покупки','Другое'], ['Зарплата','Подработка','Другое']];

const QUESTS = /*__QUESTS__*/{};
const LESSONS = /*__LESSONS__*/[];

/* ================= utils ================= */
const r1 = v => Math.round(v*10)/10;
const pad3 = v => String(Math.max(0, Math.floor(v))).padStart(3,'0');
const clamp = v => Math.max(1, Math.min(999, r1(v)));
const z = n => String(n).padStart(2,'0');
const dstr = d => d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());
const today = () => dstr(new Date());
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d); };
const addDays = (s,n) => { const d = parse(s); d.setDate(d.getDate()+n); return dstr(d); };
const wdOf = s => (parse(s).getDay()+6)%7;
const ymd = s => +s.replace(/-/g,'');
const ymdStr = n => { const s = String(n); return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6); };
const nowMin = () => { const d = new Date(); return d.getHours()*60+d.getMinutes(); };
const toMin = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
const fmtMin = m => z(Math.floor(m/60))+':'+z(m%60);
const winOf = t => { const m = toMin(t); return [Math.max(0, m-60), Math.min(1439, m+10)]; };       // привычка
const mwinOf = t => { const m = toMin(t); return [Math.max(0, m-60), Math.min(1439, m+120)]; };     // приём пищи
const fmtDay = s => new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(parse(s));
const fmtWeekday = s => new Intl.DateTimeFormat('ru-RU',{weekday:'long'}).format(parse(s));
const fmtMonth = s => new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(parse(s));
const fmtN = n => Math.round(n).toLocaleString('ru-RU').replace(/\u00a0|\u202f/g,' ');
const fmtG = v => String(v >= 10 ? Math.round(v) : r1(v)).replace('.', ',');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function rng(seed){ let h=2166136261; for (const c of String(seed)) h=Math.imul(h^c.charCodeAt(0),16777619);
  return () => { h+=0x6D2B79F5; let t=h; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const shuffle = (a, r) => { a = a.slice(); for (let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const plural = (n,a,b,c) => { const m=n%10, h=n%100; return m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c; };
const rankOf = a => a<150?'E':a<300?'D':a<450?'C':a<600?'B':a<800?'A':'S';
const tierOf = v => Math.min(4, Math.floor(v/200));
const avgOf = () => STATS.reduce((s,x)=>s+S.stats[x.k],0)/STATS.length;
const hap = {
  tap(){ try { tg.HapticFeedback.selectionChanged(); } catch(e){} },
  ok(){ try { tg.HapticFeedback.notificationOccurred('success'); } catch(e){} },
  bad(){ try { tg.HapticFeedback.notificationOccurred('error'); } catch(e){} },
  soft(){ try { tg.HapticFeedback.impactOccurred('soft'); } catch(e){} },
};
function toast(txt, sm){ const el = document.createElement('div'); el.className='toast num'+(sm?' sm':''); el.textContent=txt; document.body.appendChild(el); setTimeout(()=>el.remove(),1600); }

/* ================= storage =================
   CloudStorage: до 4096 символов на значение, поэтому состояние разбито на пять ключей */
const K = {c:'lvl4c', h:'lvl4h', d:'lvl4d', l:'lvl4l', f:'lvl4f'};
function save(){
  const {habits, day, log, tx, ...core} = S;
  while (JSON.stringify(log).length > 3800) log.pop();
  while (JSON.stringify(tx).length > 3800) tx.pop();
  const p = {c:JSON.stringify(core), h:JSON.stringify(habits), d:JSON.stringify(day), l:JSON.stringify(log), f:JSON.stringify(tx)};
  for (const x in K) { try { localStorage.setItem(K[x], p[x]); } catch(e){} if (cs) cs.setItem(K[x], p[x], ()=>{}); }
  syncSoon();
}
let saveT; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(save, 500); };
function unpack(get){ try { const c = JSON.parse(get(K.c)); if (!c || !c.stats) return null;
  c.habits = JSON.parse(get(K.h) || '[]') || []; c.day = JSON.parse(get(K.d));
  c.log = JSON.parse(get(K.l) || '[]') || []; c.tx = JSON.parse(get(K.f) || '[]') || [];
  return c.day ? c : null; } catch(e){ return null; } }
function load(){ return new Promise(res => {
  const ls = () => unpack(k => localStorage.getItem(k));
  if (!cs) return res(ls());
  cs.getItems(Object.values(K), (err, v) => { if (err || !v || !v[K.c]) return res(ls()); res(unpack(k => v[k]) || ls()); });
}); }
function wipe(){ for (const x in K) { try { localStorage.removeItem(K[x]); } catch(e){} if (cs) cs.removeItem(K[x], ()=>{}); } }

/* ================= state & rules ================= */
let S = null;
const ui = { tab:'today', ob:null, stack:[], notice:null, flash:null, lock:false, px:195, py:400, nd:null };
const TABS = ['today','char','settings'];
// опыт: намеренно мало. Множитель (1 − стат/1050)² режет рост на высоких значениях
const XP = {habit:2, meal:1, plan:3, quest:3, lesson:6, fin:2, combo:1.5};
const RAR = [1, 1.5, 2.5], RN = ['', 'Редкое', 'Эпическое'];              // редкость задания: множитель опыта
const pn = () => Math.max(2, Math.min(3, S.pn || 2));                     // заданий на характеристику в день
const qStat = q => q.t === 'l' ? 'int' : q.k;
const qTxt = (k, r, i, j) => { const a = ((QUESTS[k] || [])[r] || [])[i]; return a ? a[j] : 'Задание'; };
const PEN = {habit:2, habitStep:1, habitMax:6, quest:.5, lesson:1, meal:.5, fin:1, absent:1};

const cur = () => ui.stack[ui.stack.length-1] || null;
const log = e => { S.log.unshift(e); if (S.log.length > 70) S.log.length = 70; };
const gain = (k, base) => Math.max(.1, r1(base * Math.pow(1 - S.stats[k]/1050, 2) * (1 + Math.min(S.streak,30)/120)));
const add = (k, v) => { S.stats[k] = clamp(S.stats[k] + v); };

function newCharacter(ans){
  const sums = {}; STATS.forEach(s => sums[s.k] = 0);
  QUIZ.forEach((q,i) => sums[q[0]] += ans[i]);
  const r = rng(uid+':'+Date.now()), stats = {};
  STATS.forEach(s => stats[s.k] = clamp(40 + sums[s.k]/9*460 + (r()*16-8)));
  return {stats, start:today(), streak:0, best:0, fr:1, qn:3, pn:2, ld:[], br:[], hm:{}, nu:null, fi:{cur:'$', lim:0}, fm:{},
    habits:JSON.parse(JSON.stringify(PRESETS)), day:null, log:[{d:today(), t:'s'}], tx:[]};
}

function calcNu(d){
  const w = +d.w, h = +d.h, a = +d.age;
  if (!(a >= 14 && a <= 90 && w >= 35 && w <= 250 && h >= 130 && h <= 230)) return null;
  const bmr = 10*w + 6.25*h - 5*a + (d.sex === 'm' ? 5 : -161);                 // Миффлин — Сан Жеор
  let k = bmr * ACT[d.act][1] * (d.goal === 'cut' ? .85 : d.goal === 'bulk' ? 1.1 : 1);
  k = Math.max(k, d.sex === 'm' ? 1500 : 1200);
  const p = w * (d.goal === 'cut' ? 2 : d.goal === 'bulk' ? 1.8 : 1.6), f = w * .9;
  return [Math.round(k/10)*10, Math.round(p), Math.round(f), Math.max(0, Math.round((k - 4*p - 9*f)/4))];
}
const mealT = (day, m) => { const s = MEALS[day.nn].s[m.i]; return day.nt.map((x,j) => j === 0 ? Math.round(x*s/10)*10 : Math.round(x*s)); };
const mealName = (day, m) => MEALS[day.nn].n[m.i];
function buildMeals(first){
  const now = nowMin();
  S.day.nn = S.nu.n; S.day.nt = S.nu.tg.slice(); S.day.pd = 0;
  S.day.m = S.nu.times.map((t,i) => ({i, t, e:null, st:(first && mwinOf(t)[1] < now) ? 'x' : null}));
}
function foodTotals(day){
  const act = day.m.filter(m => m.st !== 'x'), share = act.reduce((s,m) => s + MEALS[day.nn].s[m.i], 0);
  const eat = [0,0,0,0]; act.forEach(m => m.e && m.e.forEach((x,j) => eat[j] += x));
  return {act, eat, tg:day.nt.map(x => Math.round(x*share))};
}
function checkPlan(){
  const d = S.day; if (d.pd || !d.m.length) return;
  const {act, eat, tg:T} = foodTotals(d);
  if (!act.length || !act.every(m => m.e)) return;
  if (Math.abs(eat[0]-T[0]) <= T[0]*.1 && eat[1] >= T[1]*.9) {
    const a = gain('str', XP.plan), b = gain('end', XP.plan); add('str', a); add('end', b); d.pd = 1;
    log({d:today(), t:'np', v:r1(a+b)}); hap.ok(); setTimeout(() => toast('План питания +'+fmtG(r1(a+b)), true), 400);
  }
}

function pickLesson(r, prev){
  const lvl = tierOf(S.stats.int) + 1, pick = a => a[Math.floor(r()*a.length)];
  const pool = LESSONS.map((L,i) => i).filter(i => S.br.includes(LESSONS[i].b));
  const undone = pool.filter(i => !S.ld.includes(i));
  let c = undone.filter(i => LESSONS[i].l <= lvl);
  if (c.length) { const top = Math.max(...c.map(i => LESSONS[i].l)); return {i:pick(c.filter(i => LESSONS[i].l === top)), rv:0}; }
  if (undone.length) { const low = Math.min(...undone.map(i => LESSONS[i].l)); return {i:pick(undone.filter(i => LESSONS[i].l === low)), rv:0}; }
  c = pool.filter(i => i !== prev); return {i:pick(c.length ? c : pool), rv:1};      // всё пройдено — повторение
}

// n заданий по характеристике: без повторов внутри дня и по возможности не вчерашние.
// Редкое даёт ×1,5 опыта, эпическое — ×2,5 и берётся с уровня выше
function pickQuests(k, n, r, prev, used){
  const out = [], tr0 = tierOf(S.stats[k]);
  for (let j = 0; j < n; j++) {
    const x = r(), e = out.some(q => q.e) ? 0 : x < .08 ? 2 : x < .3 ? 1 : 0, tr = e === 2 ? Math.min(4, tr0+1) : tr0;
    const taken = [...out, ...used].filter(q => q.t === 'q' && q.k === k && q.r === tr).map(q => q.i);
    let free = QUESTS[k][tr].map((_, i) => i).filter(i => !taken.includes(i));
    const fresh = free.filter(i => !prev.some(p => p.t === 'q' && p.k === k && p.r === tr && p.i === i));
    if (fresh.length) free = fresh;
    if (!free.length) continue;
    const q = {t:'q', k, r:tr, i:free[Math.floor(r()*free.length)], st:null}; if (e) q.e = e; out.push(q);
  }
  return out;
}
// добрать задания до нормы: старый формат дня или выросшая настройка
function topUp(){
  const d = S.day, r = rng(d.date+':'+uid+':'+d.q.length), n = pn();
  STATS.forEach(s => { const have = d.q.filter(q => qStat(q) === s.k && !q.x).length;
    if (have < n) d.q.push(...pickQuests(s.k, n - have, r, [], d.q)); });
  d.v = 2; if (!d.cb) d.cb = [];
}
// все задания характеристики за день закрыты — бонус
function combo(k){
  const d = S.day, qs = d.q.filter(q => qStat(q) === k); if (!d.cb) d.cb = [];
  if (qs.length < 2 || d.cb.includes(k) || !qs.every(q => q.st === 'd')) return;
  const b = gain(k, XP.combo); add(k, b); d.cb.push(k); log({d:today(), t:'cb', k, v:b});
  setTimeout(() => { hap.ok(); toast(SN[k]+' · все задания +'+fmtG(b), true); }, 700);
}
function makeDay(first){
  const t = today(), r = rng(t+':'+uid), wd = wdOf(t), now = nowMin(), prev = S.day ? S.day.q : [];
  const h = S.habits.filter(x => x.on && x.n.trim() && x.days.includes(wd))
    .map(x => ({id:x.id, n:x.n, k:x.k, t:x.t||null, st:(first && x.t && winOf(x.t)[1] < now) ? 'x' : null}))
    .sort((a,b) => (a.t?toMin(a.t):720) - (b.t?toMin(b.t):720));
  const pl = prev.find(p => p.t === 'l'), n = pn();
  const q = [{t:'l', ...pickLesson(r, pl ? pl.i : -1), st:null, att:0}, ...pickQuests('int', n-1, r, prev, [])];
  STATS.forEach(s => { if (s.k !== 'int') q.push(...pickQuests(s.k, n, r, prev, [])); });
  S.day = {date:t, h, q, m:[], nt:null, nn:0, pd:0, fl:0, v:2, cb:[]};
  if (S.nu) buildMeals(first);
}

function missHabit(h, d){
  const c = (S.hm[h.id]||0) + 1; S.hm[h.id] = c;
  const pen = Math.min(PEN.habit + PEN.habitStep*(c-1), PEN.habitMax);
  add(h.k, -pen); h.st = 'm'; h.v = pen; log({d, t:'hm', n:h.n, k:h.k, v:pen});
  return pen;
}
function endDay(clean){
  if (clean) { S.streak++; S.best = Math.max(S.best, S.streak);
    if (S.streak % 7 === 0 && S.fr < 2) { S.fr++; log({d:today(), t:'g'}); } }
  else if (S.streak > 0) { if (S.fr > 0) { S.fr--; log({d:today(), t:'f'}); } else S.streak = 0; }
}
const spentOn = d => { const n = ymd(d); return S.tx.reduce((s,t) => s + (t[0] === n && !t[3] ? t[1] : 0), 0); };
function rollover(){
  let lost = 0; const dd = S.day, y = addDays(today(), -1);
  dd.h.forEach(h => { if (h.st === null) lost += missHabit(h, dd.date); });
  dd.m.forEach(m => { if (m.st === null && !m.e) { m.st = 'm'; add('end', -PEN.meal); lost += PEN.meal; log({d:dd.date, t:'mm', n:mealName(dd, m), v:PEN.meal}); } });
  dd.q.forEach(q => { if (q.st === null) { const k = q.t==='l' ? 'int' : q.k; add(k, -PEN.quest); lost += PEN.quest; q.st = 'm';
    log(q.t==='l' ? {d:dd.date, t:'lm', i:q.i, v:PEN.quest} : {d:dd.date, t:'qm', k:q.k, r:q.r, i:q.i, v:PEN.quest}); } });
  if (!dd.fl) { add('fin', -PEN.fin); lost += PEN.fin; log({d:dd.date, t:'fm', v:PEN.fin}); }
  else if (S.fi.lim > 0 && spentOn(dd.date) <= S.fi.lim) { const g = gain('fin', XP.fin); add('fin', g); log({d:dd.date, t:'fb', v:g}); }
  endDay(!dd.h.some(h => h.st==='m') && ([...dd.h, ...dd.q].some(x => x.st==='d') || dd.fl || dd.m.some(m => m.e)));
  let d = addDays(dd.date, 1), guard = 0;
  while (d <= y && guard++ < 60) {
    let sum = 0; const wd = wdOf(d);
    S.habits.filter(x => x.on && x.days.includes(wd)).forEach(x => {
      const c = (S.hm[x.id]||0) + 1; S.hm[x.id] = c; const pen = Math.min(PEN.habit + PEN.habitStep*(c-1), PEN.habitMax); add(x.k, -pen); sum += pen; });
    STATS.forEach(s => add(s.k, -PEN.absent)); sum += PEN.absent*STATS.length;
    log({d, t:'a', v:sum}); lost += sum; endDay(false);
    d = addDays(d, 1);
  }
  ui.stack = ui.stack.filter(s => !['lesson','meal','tx'].includes(s.t));
  makeDay(false);
  if (lost) ui.notice = {lost:r1(lost)};
}
function sweep(){                                   // всё, что зависит от часов
  let ch = false, bad = false;
  if (S.day.date !== today()) { rollover(); ch = true; bad = !!ui.notice; }
  if (S.day.v !== 2) { topUp(); ch = true; }
  const now = nowMin();
  S.day.h.forEach(h => { if (h.st === null && h.t && now > winOf(h.t)[1]) { missHabit(h, today()); ch = bad = true; } });
  S.day.m.forEach(m => { if (m.st === null && !m.e && now > mwinOf(m.t)[1]) { m.st = 'm'; add('end', -PEN.meal);
    log({d:today(), t:'mm', n:mealName(S.day, m), v:PEN.meal}); ch = bad = true; } });
  if (ch) save();
  return bad;
}
function tick(){
  if (!S || ui.ob) return;
  if (sweep()) hap.bad();
  const c = cur(); if (!ui.lock && ((!c && ui.tab === 'today') || (c && (c.t === 'stat' || c.t === 'foodv')))) show({still:true});
}

function doneHabit(i){
  const h = S.day.h[i]; if (!h || h.st !== null) return;
  if (h.t) { const [a,b] = winOf(h.t), now = nowMin(); if (now < a || now > b) return tick(); }
  const g = gain(h.k, XP.habit); add(h.k, g); h.st = 'd'; h.v = g; S.hm[h.id] = 0;
  log({d:today(), t:'h', n:h.n, k:h.k, v:g}); save(); hap.ok(); toast('+'+fmtG(g)); ui.flash = 'h'+i; show({still:true});
}
function doneQuest(i){
  const q = S.day.q[i]; if (!q || q.st !== null || q.t !== 'q') return;
  const g = gain(q.k, XP.quest * RAR[q.e||0] * (q.x ? .6 : 1)); add(q.k, g); q.st = 'd'; q.v = g;
  log({d:today(), t:'q', k:q.k, r:q.r, i:q.i, v:g}); combo(q.k); save(); hap.ok(); toast('+'+fmtG(g)); ui.flash = 'q'+i; show({still:true});
}
function finishLesson(){
  const sub = cur(), q = S.day.q[sub.qi];
  if (sub.ok >= 2) { const g = gain('int', XP.lesson * (sub.ok === 3 ? 1 : .5) * (q.rv ? .5 : 1)); add('int', g); q.st = 'd'; q.v = g;
    if (!S.ld.includes(q.i)) S.ld.push(q.i); log({d:today(), t:'l', i:q.i, v:g}); combo('int'); hap.ok(); sub.res = 'pass'; }
  else if (q.att >= 2) { add('int', -PEN.lesson); q.st = 'm'; q.v = PEN.lesson; log({d:today(), t:'lm', i:q.i, v:PEN.lesson}); hap.bad(); sub.res = 'fail'; }
  else { sub.res = 'retry'; hap.bad(); }
  sub.ph = 'res'; save(); show({fx:'step'});
}
function markFin(){
  if (S.day.fl) return;
  const g = gain('fin', XP.fin); add('fin', g); S.day.fl = 1; S.day.fv = g; log({d:today(), t:'fl', v:g}); hap.ok(); toast('+'+fmtG(g));
}
function addTx(amt, cat, inc){
  const t = today(), ym = t.slice(0,7);
  S.tx.unshift([ymd(t), amt, cat, inc]);
  const m = S.fm[ym] || (S.fm[ym] = [0,0]); m[inc ? 0 : 1] += amt;
  const keys = Object.keys(S.fm).sort(); while (keys.length > 6) delete S.fm[keys.shift()];
  markFin(); save();
}

/* ================= render core ================= */
const ICONS = {
  today:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  food:'<path d="M7 3v7a2 2 0 0 0 4 0V3M9 3v18M17 21V3c-2.2 1.2-3.5 4-3.5 7.5 0 1.4 1.2 2.5 3.5 2.5"/>',
  fin:'<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  char:'<path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><path d="M12 8.5l3 1.7v3.6l-3 1.7-3-1.7v-3.6z"/>',
  settings:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
};
const TAB_NAMES = {today:'Сегодня', char:'Персонаж', settings:'Настройки'};
const CHECK = '<svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg>';
const backBtn = () => inTg ? '' : '<button class="back" data-a="back">‹ Назад</button>';
const setBack = on => { try { on ? tg.BackButton.show() : tg.BackButton.hide(); } catch(e){} };
document.addEventListener('pointerdown', e => { ui.px = e.clientX; ui.py = e.clientY; }, true);

function renderTabs(){
  const t = $('tabs');
  if (!t.firstChild) {
    t.innerHTML = '<i id="pill"></i>' + TABS.map(k => `<button data-tab="${k}"><svg viewBox="0 0 24 24">${ICONS[k]}</svg>${TAB_NAMES[k]}</button>`).join('');
    t.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => goTab(b.dataset.tab));
  }
  t.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  $('pill').style.transform = `translateX(${TABS.indexOf(ui.tab)*100}%)`;
}
function goTab(tab){ if (tab === ui.tab) return; ui.tab = tab; hap.tap(); renderTabs(); show({fx:'tab'}); }

function countUp(root){
  root.querySelectorAll('[data-count]').forEach(el => {
    const to = +el.dataset.count, t0 = performance.now(), delay = +(el.dataset.delay||0), f3 = el.dataset.f !== 'n';
    const fmt = v => f3 ? pad3(v) : fmtN(v);
    el.textContent = fmt(0);
    const f = t => { const p = Math.max(0, Math.min(1, (t-t0-delay)/1100)), e = 1 - Math.pow(1-p, 4);
      el.textContent = fmt(to*e); if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
}
function bind(root){
  root.querySelectorAll('[data-a]').forEach(el => el.onclick = () => act(el.dataset.a, el.dataset.v, el));
  root.querySelectorAll('[data-c]').forEach(el => el.onchange = () => chg(el.dataset.c, el.dataset.v, el));
  root.querySelectorAll('[data-i]').forEach(el => el.oninput = () => chg(el.dataset.i, el.dataset.v, el));
}
function mount(html, {fx='tab', still=false, o}={}){
  const v = $('view'), old = v.firstElementChild;
  if (still && old) {
    old.className = 'page still'; old.innerHTML = html; bind(old);
    old.querySelectorAll('[data-count]').forEach(el => el.textContent = el.dataset.f === 'n' ? fmtN(+el.dataset.count) : pad3(+el.dataset.count));
    return;
  }
  const g = $('ghost'), y = window.scrollY, ox = o ? o[0] : ui.px, oy = o ? o[1] : ui.py;
  g.innerHTML = '';
  if (old) {
    g.style.zIndex = fx === 'push' ? 1 : 5;
    old.className = 'page g-' + fx; old.style.top = (-y)+'px';
    old.style.setProperty('--ox', ox+'px'); old.style.setProperty('--oy', (oy+y)+'px');
    g.appendChild(old); setTimeout(() => { if (old.parentNode === g) old.remove(); }, 700);
  }
  const p = document.createElement('div'); p.className = 'page fx-' + fx;
  p.style.setProperty('--ox', ox+'px'); p.style.setProperty('--oy', oy+'px');
  ui.tl = Date.now() + 260;   // защита от случайного тапа по новой странице во время перехода
  p.innerHTML = html; v.appendChild(p); window.scrollTo(0,0); bind(p); countUp(p);
}
function show(opt={}){
  const tabs = $('tabs'), sub = cur();
  if (ui.ob) { tabs.classList.remove('on'); setBack(ui.ob.step >= 1); return mount(onboardView(), {fx:'step', ...opt}); }
  if (sub) { tabs.classList.remove('on'); setBack(true); return mount(SUBS[sub.t](sub), opt); }
  tabs.classList.add('on'); setBack(false);
  mount(TABV[ui.tab](), opt); ui.flash = null;
}
function push(sub){ sub.o = [ui.px, ui.py]; ui.stack.push(sub); hap.tap(); show({fx:'push'}); }
function back(){
  if (ui.ob) { if (ui.ob.step >= 1) { ui.ob.step--; hap.tap(); show(); } return; }
  const sub = ui.stack.pop(); if (!sub) return;
  if (sub.t === 'habit') { const h = S.habits.find(x => x.id === sub.id);
    if (h && h.c && !h.n.trim()) S.habits = S.habits.filter(x => x !== h); save(); }
  ui.lock = false; hap.tap(); show({fx:'pop', o:sub.o});
}

function radar(){
  const c = [180,152], R = 92, n = STATS.length;
  const pt = (i,r) => { const a = -Math.PI/2 + i*2*Math.PI/n; return [c[0]+r*Math.cos(a), c[1]+r*Math.sin(a)]; };
  const poly = f => STATS.map((s,i) => pt(i, f(s)).map(x=>x.toFixed(1)).join(',')).join(' ');
  let g = [.25,.5,.75,1].map(f => `<polygon class="grid" points="${poly(()=>R*f)}"/>`).join('');
  g += STATS.map((s,i) => { const [x,y] = pt(i,R); return `<line class="grid" x1="${c[0]}" y1="${c[1]}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join('');
  const labels = STATS.map((s,i) => { const [x,y] = pt(i, R+15); const cos = Math.cos(-Math.PI/2 + i*2*Math.PI/n);
    return `<text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="${Math.abs(cos) < .1 ? 'middle' : cos > 0 ? 'start' : 'end'}">${s.n}</text>`; }).join('');
  return `<svg class="radar" viewBox="0 0 360 304">${g}<polygon class="poly" points="${poly(s => R*Math.max(.04, S.stats[s.k]/999))}"/>${labels}</svg>`;
}

/* ================= tab views ================= */
const ck = (key, on, a, v) => on ? `<span class="ck on ${ui.flash===key?'flash':''}">${CHECK}</span>` : `<button class="ck" data-a="${a}" data-v="${v}"></button>`;

function mealRows(){
  const d = S.day, now = nowMin();
  return d.m.map((m, n) => {
    const T = mealT(d, m), [a, b] = mwinOf(m.t); let cls = '', sub, right;
    if (m.st === 'x') return `<div class="row off"><div class="main"><div>${mealName(d,m)}</div><div class="sub">С завтрашнего дня</div></div><span class="val num">${m.t}</span></div>`;
    if (m.e) { cls = 'done'; sub = `${fmtN(m.e[0])} ккал · Б ${m.e[1]} · Ж ${m.e[2]} · У ${m.e[3]}`;
      right = m.st === 'd' ? `<span class="val num pos">+${fmtG(m.v)}</span>${ck('m'+n, true)}` : '<span class="val">поздно</span>'; }
    else if (m.st === 'm') { sub = 'Пропущено · можно внести'; right = `<span class="val num neg">−${fmtG(PEN.meal)}</span><span class="chev">›</span>`; }
    else if (now < a) { sub = `${fmtN(T[0])} ккал · с ${fmtMin(a)}`; right = `<span class="val num">${m.t}</span>`; }
    else { sub = `${fmtN(T[0])} ккал · до ${fmtMin(b)}`; right = `<span class="val num">${m.t}</span><span class="chev">›</span>`; }
    return `<button class="row ${cls}" data-a="meal" data-v="${n}"><div class="main"><div>${mealName(d,m)}</div><div class="sub num">${sub}</div></div>${right}</button>`;
  }).join('');
}

function habitRow(h, n){
  const now = nowMin(); let cls = '', sub = SN[h.k], right;
  if (h.st === 'd') { cls = 'done'; right = `<span class="val num pos">+${fmtG(h.v)}</span>${ck('h'+n, true)}`; }
  else if (h.st === 'm') { cls = 'off'; sub = 'Пропущено'; right = `<span class="val num neg">−${fmtG(h.v)}</span>`; }
  else if (h.st === 'x') { cls = 'off'; sub = 'С завтрашнего дня'; right = ''; }
  else if (h.t && now < winOf(h.t)[0]) { sub += ' · с ' + fmtMin(winOf(h.t)[0]); right = `<span class="val num">${h.t}</span>`; }
  else { if (h.t) sub += ' · до ' + fmtMin(winOf(h.t)[1]); right = `<span class="val num">+${fmtG(gain(h.k, XP.habit))}</span>${ck('h'+n, false, 'hDone', n)}`; }
  return `<div class="row ${cls}"><div class="main"><div>${esc(h.n)}</div><div class="sub">${sub}</div></div>${right}</div>`;
}
function questRow(q, n){
  if (q.t === 'l') { const L = LESSONS[q.i];
    const right = q.st === 'd' ? `<span class="val num pos">+${fmtG(q.v)}</span>${ck('q'+n, true)}` : q.st === 'm' ? `<span class="val num neg">−${fmtG(q.v)}</span>`
      : `<span class="val num">+${fmtG(gain('int', XP.lesson*(q.rv?.5:1)))}</span><span class="chev">›</span>`;
    return `<button class="row ${q.st==='d'?'done':q.st==='m'?'off':''}" data-a="lesson" data-v="${n}"><div class="main"><div>${L.t}</div><div class="sub">${BR[L.b]} · ${q.st==='m'?'тест не сдан':q.rv?'повторение':'урок и тест'}</div></div>${right}</button>`; }
  const right = q.st === 'd' ? `<span class="val num pos">+${fmtG(q.v)}</span>${ck('q'+n, true)}` : q.st === 'm' ? `<span class="val num neg">−${fmtG(q.v)}</span>`
    : `<span class="val num">+${fmtG(gain(q.k, XP.quest * RAR[q.e||0] * (q.x ? .6 : 1)))}</span>${ck('q'+n, false, 'qDone', n)}`;
  return `<div class="row ${q.st==='d'?'done':q.st==='m'?'off':''}"><div class="main"><div class="qt r${q.e||0}">${qTxt(q.k,q.r,q.i,0)}${q.e ? ' · '+RN[q.e] : ''}${q.x ? ' · дополнительное' : ''}</div><div>${qTxt(q.k,q.r,q.i,1)}</div></div>${right}</div>`;
}
function finRow(){
  const d = S.day, spent = spentOn(d.date);
  return `<button class="row ${d.fl?'done':''}" data-a="open" data-v="finv"><div class="main"><div>Учёт за день</div><div class="sub num">${d.fl ? `Расход ${fmtN(spent)} ${S.fi.cur}` : 'Записать траты или отметить день без трат'}</div></div>
    ${d.fl ? `<span class="val num pos">+${fmtG(d.fv||0)}</span>${ck('f', true)}` : `<span class="val num">+${fmtG(gain('fin', XP.fin))}</span><span class="chev">›</span>`}</button>`;
}
// сколько дел по характеристике осталось сегодня
function pendingFor(k){
  const d = S.day; let n = 0;
  d.h.forEach(h => { if (h.k === k && h.st === null) n++; });
  d.q.forEach(q => { if (q.st === null && ((q.t === 'q' && q.k === k) || (q.t === 'l' && k === 'int'))) n++; });
  if (k === 'end') d.m.forEach(m => { if (m.st === null && !m.e) n++; });
  if (k === 'fin' && !d.fl) n++;
  return n;
}

function todayView(){
  const d = S.day; let i = 0;
  const hs = d.h.filter(x => x.st !== 'x'), ms = d.m.filter(x => x.st !== 'x');
  const total = hs.length + ms.length + d.q.length + 1;
  const done = hs.filter(x => x.st === 'd').length + ms.filter(x => x.e).length + d.q.filter(x => x.st === 'd').length + (d.fl ? 1 : 0);
  return `<div class="rv" style="--i:${i++}"><div class="eyebrow">${fmtWeekday(d.date)}, ${fmtDay(d.date)}</div><div class="title">Сегодня</div></div>
    ${ui.notice ? `<div class="card notice rv" style="--i:${i++}"><div><div>Пропуски</div><div class="neg num" style="font-size:13px;margin-top:2px">−${fmtG(ui.notice.lost)} в сумме по характеристикам</div></div><button class="x" data-a="closeNotice">×</button></div>` : ''}
    ${trialSoon() ? `<div class="card notice rv" style="--i:${i++}"><div><div>Бесплатно до ${fmtMs(acc.until)}</div><div class="sub" style="font-size:13px;color:var(--sec);margin-top:2px">Дальше ${acc.price}⭐ в месяц</div></div><button class="chip on" style="flex:none;padding:9px 16px" data-a="pay">Оформить</button></div>` : ''}
    <div class="card rv" style="--i:${i++}"><div class="metrics">
      <div class="metric"><b class="num">${done}<small> / ${total}</small></b><span>Сделано</span></div>
      <div class="metric"><b class="num">${S.streak}</b><span>Серия</span></div>
      <div class="metric"><b>${rankOf(avgOf())}</b><span>Ранг</span></div></div>
      <div class="daybar"><i style="width:${done/total*100}%"></i></div></div>
    ${d.h.length ? `<div class="section rv" style="--i:${i++}">Рутина</div><div class="card group rv" style="--i:${i++}">${d.h.map(habitRow).join('')}</div>` : ''}
    ${d.m.length ? `<div class="section rv" style="--i:${i++}">Питание</div><div class="card group rv" style="--i:${i++}">${mealRows()}</div>` : ''}
    ${STATS.map(s => { const rows = d.q.map((q, n) => [q, n]).filter(([q]) => qStat(q) === s.k); if (!rows.length) return '';
      const dn = rows.filter(([q]) => q.st === 'd').length, j = Math.min(i++, 9);
      return `<div class="section rv" style="--i:${j}">${s.n}<span class="num ${dn === rows.length ? 'pos' : ''}" style="float:right">${dn} / ${rows.length}</span></div><div class="card group rv" style="--i:${j}">${rows.map(([q, n]) => questRow(q, n)).join('')}${s.k === 'fin' ? finRow() : ''}</div>`; }).join('')}
`;
}

function foodView(){
  const head = `<div class="rv"><div class="eyebrow">${S.nu ? GOALS[S.nu.goal] : 'КБЖУ'}</div><div class="title">Питание</div></div>`;
  if (!S.nu) return head + `<div class="card rv" style="--i:1;padding:22px 18px"><div style="font-size:19px;font-weight:600">Питание не настроено</div>
    <div class="foot" style="margin:6px 0 18px">Цель, норма калорий и приёмы пищи по времени.</div><button class="btn" data-a="open" data-v="nu">Настроить</button></div>`;
  const d = S.day;
  if (!d.m.length) return head + '<div class="empty rv" style="--i:1">План начнётся завтра</div>';
  const {eat, tg:T} = foodTotals(d), pct = T[0] ? Math.min(1, eat[0]/T[0]) : 0;
  const bar = (n, j, i) => `<div class="top"><span>${n}</span><span class="num">${eat[j]} / ${T[j]} г</span></div><div class="bar"><i class="${eat[j] > T[j]*1.15 ? 'over' : ''}" style="--i:${i};width:${T[j] ? Math.min(100, eat[j]/T[j]*100) : 0}%"></i></div>`;
  return head + `<div class="card rv" style="--i:1"><div class="kcal">
      <svg viewBox="0 0 96 96"><circle class="ringb" cx="48" cy="48" r="42"/><circle class="ringp" cx="48" cy="48" r="42" style="stroke-dashoffset:${264*(1-pct)}"/></svg>
      <div><b class="num" data-count="${eat[0]}" data-f="n">${fmtN(eat[0])}</b><span class="num">из ${fmtN(T[0])} ккал</span></div></div>
      <div class="macro">${bar('Белки',1,0)}${bar('Жиры',2,1)}${bar('Углеводы',3,2)}</div></div>
    <div class="foot rv" style="--i:1">${d.pd ? '<span class="pos">План выполнен</span>' : 'План: калории в пределах 10% от цели, белок не меньше 90%.'}</div>
    <div class="section rv" style="--i:2">Приёмы пищи</div><div class="card group rv" style="--i:3">${mealRows()}</div>`;
}

function finView(){
  const t = today(), ym = t.slice(0,7), m = S.fm[ym] || [0,0], spent = spentOn(t), lim = S.fi.lim, c = S.fi.cur;
  const groups = [];
  S.tx.slice(0, 40).forEach((x, idx) => { const g = groups[groups.length-1]; if (g && g.d === x[0]) g.items.push([x, idx]); else groups.push({d:x[0], items:[[x, idx]]}); });
  const list = groups.map((g, n) => { const ds = ymdStr(g.d);
    return `<div class="section rv" style="--i:${Math.min(4+n,9)}">${ds===t?'Сегодня':ds===addDays(t,-1)?'Вчера':fmtDay(ds)}</div>
    <div class="card group rv" style="--i:${Math.min(5+n,10)}">${g.items.map(([x, idx]) => `<button class="row" data-a="txDel" data-v="${idx}"><div class="main">${CATS[x[3]][x[2]]}</div><div class="val num ${x[3]?'pos':''}">${x[3]?'+':'−'}${fmtN(x[1])}</div></button>`).join('')}</div>`; }).join('');
  return `<div class="rv"><div class="eyebrow">${fmtMonth(t)}</div><div class="title">Финансы</div></div>
    <div class="card rv" style="--i:1"><div class="metrics">
      <div class="metric"><b class="num s">${fmtN(m[0])}</b><span>Доход</span></div>
      <div class="metric"><b class="num s">${fmtN(m[1])}</b><span>Расход</span></div>
      <div class="metric"><b class="num s ${m[0]-m[1] < 0 ? 'neg' : ''}">${fmtN(m[0]-m[1])}</b><span>Баланс</span></div></div></div>
    <div class="card rv" style="--i:2;margin-top:12px"><div style="padding:18px"><div class="eyebrow">Сегодня</div>
      <div class="big num" style="margin-top:6px"><span data-count="${spent}" data-f="n">${fmtN(spent)}</span> <span style="font-size:19px;color:var(--sec);font-weight:500">${lim ? 'из '+fmtN(lim)+' ' : ''}${c}</span></div></div>
      ${lim ? `<div class="daybar"><i class="${spent > lim ? 'over' : ''}" style="width:${Math.min(100, spent/lim*100)}%"></i></div>` : ''}</div>
    <div class="btns rv" style="--i:3;margin-top:12px"><button class="btn" data-a="txNew" data-v="0">Расход</button><button class="btn sec" data-a="txNew" data-v="1">Доход</button></div>
    ${S.day.fl ? '' : '<button class="link rv" style="--i:3" data-a="finNone">Сегодня без трат</button>'}
    ${list || '<div class="empty rv" style="--i:4">Операций пока нет</div>'}`;
}

function charView(){
  const avg = avgOf();
  const tile = (st, n) => { const v = S.stats[st.k], p = pendingFor(st.k);
    return `<button class="tile" data-a="stat" data-v="${st.k}" style="--i:${n}">
      <div class="tn">${st.n}</div><div class="tv num" data-count="${Math.floor(v)}" data-delay="${200+n*60}">${pad3(v)}</div>
      <div class="ts">${p ? `${p} ${plural(p,'дело','дела','дел')} сегодня` : `Уровень ${tierOf(v)+1}`}</div>
      <div class="bar"><i style="--i:${n};width:${v/999*100}%"></i></div></button>`; };
  return `<div class="rv"><div class="eyebrow">Ранг ${rankOf(avg)} · среднее ${pad3(avg)}</div><div class="title">Персонаж</div></div>
    <div class="card rv" style="--i:1">${radar()}</div>
    <div class="section rv" style="--i:2">Характеристики</div>
    <div class="tiles rv" style="--i:3">${STATS.map(tile).join('')}</div>
    <div class="foot rv" style="--i:3">Нажми на характеристику — там её задания и привычки.</div>`;
}

// экран одной характеристики
function statView(sub){
  const k = sub.k, v = S.stats[k], tr = tierOf(v), d = S.day;
  const lo = tr * 200, hi = tr === 4 ? 999 : (tr + 1) * 200, pct = Math.min(1, (v - lo) / (hi - lo));
  const rows = [];
  d.h.forEach((h, n) => { if (h.k === k) rows.push(habitRow(h, n)); });
  d.q.forEach((q, n) => { if ((q.t === 'q' && q.k === k) || (q.t === 'l' && k === 'int')) rows.push(questRow(q, n)); });
  if (k === 'end' && d.m.length) rows.push(mealRows());
  if (k === 'fin') rows.push(finRow());
  const extra = k !== 'int' && !d.q.some(q => q.t === 'q' && q.k === k && q.x);
  const nav = (a, name, val) => `<button class="row" data-a="open" data-v="${a}"><div class="main">${name}</div><span class="val">${val || ''}</span><span class="chev">›</span></button>`;
  const tools = k === 'end' ? (S.nu ? nav('foodv', 'Питание', fmtN(S.nu.tg[0]) + ' ккал') : nav('nu', 'Настроить питание'))
    : k === 'fin' ? nav('finv', 'Доходы и расходы') + nav('fi', 'Лимит и валюта', S.fi.lim ? fmtN(S.fi.lim) + ' ' + S.fi.cur : S.fi.cur)
    : k === 'int' ? nav('br', 'Темы уроков', S.br.length) + `<div class="row"><div class="main">Уроков пройдено</div><div class="val num">${S.ld.length}</div></div>` : '';
  const hab = S.habits.filter(h => h.k === k);
  const hist = S.log.filter(e => logStat(e) === k).slice(0, 6).map(e => { const [a, b, val, c] = jLabel(e);
    return `<div class="row"><div class="main"><div>${a}</div><div class="sub">${e.d === today() ? 'Сегодня' : fmtDay(e.d)}</div></div><div class="val num ${c}">${val}</div></div>`; }).join('');
  return `${backBtn()}<div class="rv"><div class="eyebrow">Уровень ${tr+1}</div><div class="title">${SN[k]}</div></div>
    <div class="card rv" style="--i:1"><div style="padding:18px 18px 16px">
      <div class="big num" data-count="${Math.floor(v)}">${pad3(v)}</div>
      <div class="sub" style="font-size:13px;color:var(--sec);margin-top:4px">${tr === 4 ? 'Максимальный уровень' : `До уровня ${tr+2} — ${Math.ceil(hi - v)}`}</div>
      <div class="bar" style="margin-top:12px"><i style="width:${pct*100}%"></i></div></div></div>
    <div class="section rv" style="--i:2">Сегодня</div>
    ${rows.length ? `<div class="card group rv" style="--i:3">${rows.join('')}</div>` : `<div class="card rv" style="--i:3;padding:16px 18px;color:var(--sec)">На сегодня дел нет</div>`}
    ${extra ? `<button class="btn sec rv" style="--i:4;margin-top:12px" data-a="extra" data-v="${k}">Взять ещё задание</button>
      <div class="foot rv" style="--i:4">Одно в день, 60% опыта. Не сделаешь — минус, как за обычное.</div>` : ''}
    ${tools ? `<div class="section rv" style="--i:5">Инструменты</div><div class="card group rv" style="--i:5">${tools}</div>` : ''}
    <div class="section rv" style="--i:6">Привычки</div>
    <div class="card group rv" style="--i:6">${hab.map(h => `<button class="row" data-a="hEdit" data-v="${h.id}"><div class="main"><div>${esc(h.n)}</div><div class="sub">${h.on ? daysTxt(h) + (h.t ? ' · ' + h.t : '') : 'Выключена'}</div></div><span class="chev">›</span></button>`).join('')}
      <button class="row" data-a="hNew" data-v="${k}"><div class="main">Новая привычка</div><span class="chev">+</span></button></div>
    ${hist ? `<div class="section rv" style="--i:7">История</div><div class="card group rv" style="--i:7">${hist}</div>` : ''}`;
}

function settingsView(){
  const nav = (a, name, val) => `<button class="row" data-a="open" data-v="${a}"><div class="main">${name}</div><span class="val">${val}</span><span class="chev">›</span></button>`;
  const paid = acc && acc.paidUntil > Date.now();
  const subBlock = acc ? `<div class="section rv" style="--i:1;margin-top:0">${paid ? 'Подписка' : 'Пробный период'}</div>
    <div class="card group rv" style="--i:1">
      <div class="row"><div class="main">${paid ? (acc.sub ? 'Продлится' : 'Активна до') : 'Бесплатно до'}</div><div class="val">${fmtMs(acc.until)}</div></div>
      ${paid ? '' : `<button class="row" data-a="pay"><div class="main">Оформить подписку</div><span class="val num">${acc.price}⭐ / мес.</span><span class="chev">›</span></button>`}
      <button class="row" data-a="invite"><div class="main">Пригласить друга<div class="sub">+${acc.refDays} дня бесплатно тебе и другу · приглашено ${acc.refs}</div></div><span class="chev">›</span></button></div>
    <div class="section rv" style="--i:2">Параметры</div>` : '';
  return `<div class="rv"><div class="eyebrow">Параметры</div><div class="title">Настройки</div></div>
    ${subBlock}
    <div class="card group rv" style="--i:2">
      ${nav('habits', 'Рутина', S.habits.filter(h => h.on).length)}
      ${nav('br', 'Темы уроков', S.br.length)}
      ${nav('nu', 'Питание', S.nu ? fmtN(S.nu.tg[0])+' ккал' : 'Выкл.')}
      ${nav('fi', 'Финансы', S.fi.lim ? fmtN(S.fi.lim)+' '+S.fi.cur : S.fi.cur)}</div>
    <div class="section rv" style="--i:2">Задания</div>
    <div class="card group rv" style="--i:3"><div class="row"><div class="main">На каждую характеристику</div>
      <div class="step"><button data-a="qn" data-v="-1">−</button><span class="num" id="qn">${pn()}</span><button data-a="qn" data-v="1">+</button></div></div></div>
    <div class="foot rv" style="--i:3">Столько заданий в день по каждой из семи характеристик. Закрыл все по одной — бонус. Редкие и эпические дают больше опыта.</div>
    <div class="section rv" style="--i:4">Статистика</div>
    <div class="card group rv" style="--i:5">
      <div class="row"><div class="main">Лучшая серия</div><div class="val num">${S.best}</div></div>
      <div class="row"><div class="main">Заморозки</div><div class="val num">${S.fr} из 2</div></div>
      <div class="row"><div class="main">Уроков пройдено</div><div class="val num">${S.ld.length}</div></div>
      <div class="row"><div class="main">Начало</div><div class="val">${fmtDay(S.start)}</div></div></div>
    <div class="card group rv" style="--i:6;margin-top:30px">${nav('guide', 'Как пользоваться', '')}${nav('rules', 'Правила', '')}${nav('journal', 'Журнал', '')}${acc && acc.admin ? nav('admin', 'Админка', '') : ''}</div>
    <div class="card group rv" style="--i:7;margin-top:12px"><button class="row" data-a="reset" style="justify-content:center"><span class="neg">Сбросить прогресс</span></button></div>`;
}
const TABV = {today:todayView, char:charView, settings:settingsView};

/* ================= sub pages ================= */
function lessonView(sub){
  const q = S.day.q[sub.qi], L = LESSONS[q.i];
  if (sub.ph === 'test') { const [qt, opts] = L.q[sub.n];
    return `${backBtn()}<div class="progress"><i style="width:${sub.n/3*100}%"></i></div>
      <div class="eyebrow num rv">${sub.n+1} / 3</div><div class="q rv" style="--i:1">${qt}</div>
      <div class="card group rv" style="--i:2;margin-top:28px">${sub.ord[sub.n].map(o => `<button class="row opt" data-a="lAns" data-v="${o}"><div class="main">${opts[o]}</div></button>`).join('')}</div>`; }
  if (sub.ph === 'res') { const pass = sub.res === 'pass', retry = sub.res === 'retry';
    return `<div class="result">${pass ? '<svg class="check" viewBox="0 0 56 56"><circle cx="28" cy="28" r="26"/><path d="M17 29l7 7 15-16"/></svg>' : ''}
      <div class="bigr num rv">${sub.ok} / 3</div>
      <div class="line rv num ${pass?'pos':retry?'':'neg'}" style="--i:1">${pass ? '+'+fmtG(q.v)+' · Интеллект' : retry ? 'Осталась одна попытка' : 'Не сдано · −'+fmtG(PEN.lesson)}</div>
      <button class="btn rv" style="--i:2" data-a="${retry?'lRead':'back'}">${retry?'К материалу':'Готово'}</button></div>`; }
  const foot = q.st === 'd' ? `<div class="foot c pos num">Сдано · +${fmtG(q.v)}</div>` : q.st === 'm' ? '<div class="foot c neg">Не сдано</div>'
    : `<button class="btn" data-a="lStart">Пройти тест</button><div class="foot c">3 вопроса · ${q.att ? 'осталась одна попытка' : 'две попытки'}</div>`;
  return `${backBtn()}<div class="rv"><div class="eyebrow">${BR[L.b]} · уровень ${L.l}${q.rv?' · повторение':''}</div><div class="title">${L.t}</div></div>
    <div class="card group rv" style="--i:1">${L.p.map((p,n) => `<div class="row top"><div class="idx num">${n+1}</div><div class="main">${p}</div></div>`).join('')}</div>
    <div class="rv" style="--i:2;margin-top:24px">${foot}</div>`;
}

function mealView(sub){
  const d = S.day, m = d.m[sub.mi], T = mealT(d, m), [a] = mwinOf(m.t), e = m.e || ['','','',''];
  const head = `${backBtn()}<div class="rv"><div class="eyebrow num">${m.t}</div><div class="title">${mealName(d, m)}</div></div>
    <div class="card rv" style="--i:1"><div class="metrics" style="grid-template-columns:repeat(4,1fr)">${['Ккал','Белки','Жиры','Углев.'].map((n,j) => `<div class="metric" style="padding:14px 12px"><b class="num s">${fmtN(T[j])}</b><span>${n}</span></div>`).join('')}</div></div>
    <div class="foot rv" style="--i:1">Цель на этот приём.</div>`;
  if (m.st === null && !m.e && nowMin() < a) return head + `<div class="empty rv" style="--i:2">Откроется в ${fmtMin(a)}</div>`;
  const row = (n, id, j, u) => `<div class="row"><div class="main">${n}</div><input class="numin" type="number" inputmode="decimal" id="${id}" value="${e[j]}" placeholder="${j ? T[j] : 'авто'}"><span class="val" style="width:34px">${u}</span></div>`;
  return head + `<div class="section rv" style="--i:2">Съедено</div>
    <div class="card group rv" style="--i:3">${row('Белки','mp',1,'г')}${row('Жиры','mf',2,'г')}${row('Углеводы','mc',3,'г')}${row('Калории','mk',0,'ккал')}</div>
    <div class="foot rv" style="--i:3">Калории можно не вводить: посчитаются из БЖУ.</div>
    <div class="rv" style="--i:4;margin-top:24px"><button class="btn" data-a="mSave">Сохранить</button><button class="link" data-a="mPlan">Съел по плану</button></div>`;
}

function txView(sub){
  return `${backBtn()}<div class="rv"><div class="eyebrow">${sub.inc ? 'Доход' : 'Расход'} · ${S.fi.cur}</div>
    <input class="name num" id="txAmt" type="number" inputmode="decimal" placeholder="0"></div>
    <div class="chips rv" style="--i:1">${CATS[sub.inc].map((c,i) => `<button class="chip w ${sub.cat===i?'on':''}" data-a="txCat" data-v="${i}">${c}</button>`).join('')}</div>
    <div class="rv" style="--i:2;margin-top:30px"><button class="btn" data-a="txSave">Сохранить</button></div>`;
}

const daysTxt = h => h.days.length === 7 ? 'каждый день' : h.days.slice().sort().map(d => DAYS[d]).join(', ');
function habitRows(edit){
  return S.habits.map(h => `<div class="row">
    <${edit?'button':'div'} class="main" ${edit?`data-a="hEdit" data-v="${h.id}"`:''}><div>${esc(h.n)}</div><div class="sub">${SN[h.k]} · ${daysTxt(h)}</div></${edit?'button':'div'}>
    ${h.t ? `<input type="time" class="time" value="${h.t}" data-c="hTime" data-v="${h.id}">` : ''}
    <button class="sw ${h.on?'on':''}" data-a="hOn" data-v="${h.id}"><i></i></button></div>`).join('');
}
function habitsView(){
  return `${backBtn()}<div class="rv"><div class="eyebrow">Каждый день</div><div class="title">Рутина</div></div>
    <div class="card group rv" style="--i:1">${habitRows(true)}
      ${S.habits.length < 12 ? '<button class="row" data-a="hNew"><div class="main">Новая привычка</div><span class="chev">+</span></button>' : ''}</div>
    <div class="foot rv" style="--i:1">Изменения действуют с завтрашнего дня.</div>`;
}
function habitView(sub){
  const h = S.habits.find(x => x.id === sub.id); if (!h) return backBtn();
  return `${backBtn()}<div class="rv"><div class="eyebrow">Привычка</div>
    ${h.c ? `<input class="name" value="${esc(h.n)}" placeholder="Название" maxlength="28" data-i="hName">` : `<div class="title">${esc(h.n)}</div>`}</div>
    <div class="card group rv" style="--i:1"><div class="row"><div class="main">По времени</div><button class="sw ${h.t?'on':''}" data-a="hTimed"><i></i></button></div>
      ${h.t ? `<div class="row"><div class="main">Время</div><input type="time" class="time" value="${h.t}" data-c="hTime" data-v="${h.id}"></div>` : ''}</div>
    ${h.t ? '<div class="foot">Отметка открыта за час до и 10 минут после.</div>' : ''}
    <div class="section rv" style="--i:2">Дни</div>
    <div class="chips rv" style="--i:3">${DAYS.map((d,i) => `<button class="chip ${h.days.includes(i)?'on':''}" data-a="hDay" data-v="${i}">${d}</button>`).join('')}</div>
    ${h.c ? `<div class="section rv" style="--i:4">Характеристика</div>
      <div class="chips rv" style="--i:5">${STATS.map(s => `<button class="chip w ${h.k===s.k?'on':''}" data-a="hStat" data-v="${s.k}">${s.n}</button>`).join('')}</div>
      <div class="card group rv" style="--i:6;margin-top:30px"><button class="row" data-a="hDel" style="justify-content:center"><span class="neg">Удалить</span></button></div>` : ''}`;
}

const brCount = b => LESSONS.filter(L => L.b === b).length;
const brChips = () => `<div class="chips">${Object.keys(BR).map(b => `<button class="chip h ${S.br.includes(b)?'on':''}" data-a="brT" data-v="${b}">${BR[b]}<small>${brCount(b)} уроков</small></button>`).join('')}</div>`;
function brView(){
  return `${backBtn()}<div class="rv"><div class="eyebrow">Интеллект</div><div class="title">Темы уроков</div></div>
    <div class="rv" style="--i:1">${brChips()}</div><div class="foot rv" style="--i:2">Уроки идут от простых к сложным. Уровень открывается с ростом Интеллекта.</div>`;
}

function nuDraft(){ const n = S.nu; return n ? JSON.parse(JSON.stringify(n)) : {sex:'m', age:'', w:'', h:'', act:1, goal:'keep', n:3, times:MEALS[3].t.slice()}; }
function nuRes(d){ const t = calcNu(d);
  return t ? `<div style="padding:18px"><div class="eyebrow">Норма в день</div><div class="big num" style="margin-top:6px">${fmtN(t[0])} <span style="font-size:19px;color:var(--sec);font-weight:500">ккал</span></div>
    <div class="num" style="color:var(--sec);margin-top:4px">Белки ${t[1]} г · Жиры ${t[2]} г · Углеводы ${t[3]} г</div></div>`
    : '<div style="padding:18px;color:var(--sec)">Укажи возраст, вес и рост</div>'; }
function nuForm(){
  const d = ui.nd, chips = (a, items, cls) => `<div class="chips">${items.map(([v, n]) => `<button class="chip ${cls} ${String(d[a])===String(v)?'on':''}" data-a="nuSet" data-v="${a}:${v}">${n}</button>`).join('')}</div>`;
  const inp = (n, k, u) => `<div class="row"><div class="main">${n}</div><input class="numin" type="number" inputmode="decimal" value="${d[k]}" data-i="nuNum" data-v="${k}"><span class="val" style="width:28px">${u}</span></div>`;
  return `<div class="section rv" style="--i:1;margin-top:0">Цель</div><div class="rv" style="--i:1">${chips('goal', Object.entries(GOALS), 'w')}</div>
    <div class="section rv" style="--i:2">О себе</div><div class="rv" style="--i:2">${chips('sex', [['m','Мужчина'],['f','Женщина']], '')}</div>
    <div class="card group rv" style="--i:2;margin-top:8px">${inp('Возраст','age','лет')}${inp('Вес','w','кг')}${inp('Рост','h','см')}</div>
    <div class="section rv" style="--i:3">Тренировок в неделю</div><div class="rv" style="--i:3">${chips('act', ACT.map((a,i) => [i, a[0]]), 'h')}</div>
    <div class="section rv" style="--i:4">Приёмов пищи</div><div class="rv" style="--i:4">${chips('n', [[3,'3'],[4,'4'],[5,'5']], '')}</div>
    <div class="card group rv" style="--i:4;margin-top:8px">${d.times.map((t,i) => `<div class="row"><div class="main">${MEALS[d.n].n[i]}</div><input type="time" class="time" value="${t}" data-c="nuTime" data-v="${i}"></div>`).join('')}</div>
    <div class="foot rv" style="--i:4">Приём пищи вносится за час до и два часа после этого времени.</div>
    <div class="card rv" id="nuRes" style="--i:5;margin-top:24px">${nuRes(d)}</div>`;
}
function nuView(){
  if (!ui.nd) ui.nd = nuDraft();
  return `${backBtn()}<div class="rv"><div class="eyebrow">КБЖУ</div><div class="title">Питание</div></div>${nuForm()}
    <div class="rv" style="--i:6;margin-top:16px"><button class="btn" data-a="nuSave">Сохранить</button>${S.nu ? '<button class="link neg" data-a="nuOff">Отключить питание</button>' : ''}</div>
    <div class="foot c rv" style="--i:6">Расчёт по формуле Миффлина — Сан Жеора. Новый план действует с завтрашнего дня.</div>`;
}
function fiForm(){
  return `<div class="section rv" style="--i:1;margin-top:0">Валюта</div>
    <div class="chips rv" style="--i:1">${CUR.map(c => `<button class="chip ${S.fi.cur===c?'on':''}" data-a="fiCur" data-v="${c}">${c}</button>`).join('')}</div>
    <div class="section rv" style="--i:2">Лимит</div>
    <div class="card group rv" style="--i:2"><div class="row"><div class="main">Расход в день</div><input class="numin" style="width:120px" type="number" inputmode="decimal" value="${S.fi.lim || ''}" placeholder="нет" data-i="fiLim"></div></div>
    <div class="foot rv" style="--i:2">День в пределах лимита даёт дополнительный опыт. Можно оставить пустым.</div>`;
}
function fiView(){ return `${backBtn()}<div class="rv"><div class="eyebrow">Учёт</div><div class="title">Финансы</div></div>${fiForm()}`; }

function rulesView(){
  const r = (a, b) => `<div class="row"><div class="main">${a}<div class="sub">${b}</div></div></div>`;
  return `${backBtn()}<div class="rv"><div class="eyebrow">Как это работает</div><div class="title">Правила</div></div>
    <div class="card group rv" style="--i:1">
      ${r('Опыт', 'Чем выше характеристика, тем меньше опыта за то же действие. С уровнем задания становятся тяжелее')}
      ${r('Привычка по времени', 'Отметка открыта за час до и 10 минут после. Не успел — пропуск')}
      ${r('Пропуск привычки', `−${PEN.habit} к характеристике, каждый следующий подряд на ${PEN.habitStep} больше, максимум −${PEN.habitMax}`)}
      ${r('Урок', '3 из 3 — полный опыт, 2 из 3 — половина. Две попытки. Повторение — половина опыта')}
      ${r('Задания', 'По 2–3 в день на каждую характеристику. Редкое — в полтора раза больше опыта, эпическое — в два с половиной и взято с уровня выше')}
      ${r('Все задания характеристики', 'Закрыл все за день — бонус к ней')}
      ${r('Невыполненное задание', `−${fmtG(PEN.quest)} к характеристике за каждое`)}
      ${r('Питание', `Приём пищи вовремя — опыт в Дисциплину. Пропущенный — −${fmtG(PEN.meal)} к Выносливости. Выполненный план дня — опыт в Силу и Выносливость`)}
      ${r('Финансы', `Запись за день — опыт. День без записи — −${PEN.fin}. День в пределах лимита — ещё опыт`)}
      ${r('День без входа', `−${PEN.absent} ко всем характеристикам и пропуск всех привычек`)}
      ${r('Серия', 'Дни без пропусков в рутине. До +25% к опыту')}
      ${r('Заморозка', 'Каждые 7 дней серии. Сохраняет серию при пропуске')}</div>`;
}

function jLabel(e){ try { switch (e.t) {
    case 'h': return [esc(e.n), SN[e.k], '+'+fmtG(e.v), 'pos'];
    case 'hm': return [esc(e.n), 'Пропущено', '−'+fmtG(e.v), 'neg'];
    case 'q': return [qTxt(e.k,e.r,e.i,1), SN[e.k], '+'+fmtG(e.v), 'pos'];
    case 'cb': return ['Все задания дня', SN[e.k], '+'+fmtG(e.v), 'pos'];
    case 'qm': return [qTxt(e.k,e.r,e.i,1), 'Не выполнено', '−'+fmtG(e.v), 'neg'];
    case 'l': return [LESSONS[e.i].t, 'Тест сдан', '+'+fmtG(e.v), 'pos'];
    case 'lm': return [LESSONS[e.i].t, 'Тест не сдан', '−'+fmtG(e.v), 'neg'];
    case 'mm': return [esc(e.n), 'Приём пищи пропущен', '−'+fmtG(e.v), 'neg'];
    case 'np': return ['План питания', 'Сила и Выносливость', '+'+fmtG(e.v), 'pos'];
    case 'fl': return ['Учёт финансов', 'Финансы', '+'+fmtG(e.v), 'pos'];
    case 'fb': return ['Расходы в лимите', 'Финансы', '+'+fmtG(e.v), 'pos'];
    case 'fm': return ['Учёт финансов', 'Не записано', '−'+fmtG(e.v), 'neg'];
    case 'a': return ['День пропущен', 'В сумме по всем характеристикам', '−'+fmtG(e.v), 'neg'];
    case 'f': return ['Заморозка', 'Серия сохранена', '', ''];
    case 'g': return ['Новая заморозка', '7 дней серии', '+1', ''];
    default: return ['Начало', 'Персонаж создан', '', ''];
  } } catch(x) { return ['—', '', '', '']; } }
// к какой характеристике относится запись журнала
function logStat(e){
  if (e.k) return e.k;
  if (e.t === 'l' || e.t === 'lm') return 'int';
  if (e.t === 'fl' || e.t === 'fb' || e.t === 'fm') return 'fin';
  if (e.t === 'mm' || e.t === 'np') return 'end';
  return null;
}
function journalView(){
  const label = jLabel;
  const groups = [];
  S.log.slice().sort((a,b) => a.d<b.d?1:a.d>b.d?-1:0).forEach(e => { const g = groups[groups.length-1];
    if (g && g.d === e.d) g.items.push(e); else groups.push({d:e.d, items:[e]}); });
  return `${backBtn()}<div class="rv"><div class="eyebrow">История</div><div class="title">Журнал</div></div>` + groups.map((g,n) => `
    <div class="section rv" style="--i:${Math.min(n*2+1,9)}">${g.d===today()?'Сегодня':g.d===addDays(today(),-1)?'Вчера':fmtDay(g.d)}</div>
    <div class="card group rv" style="--i:${Math.min(n*2+2,10)}">${g.items.map(e => { const [a,b,v,c] = label(e);
      return `<div class="row"><div class="main"><div>${a}</div><div class="sub">${b}</div></div><div class="val num ${c}">${v}</div></div>`; }).join('')}</div>`).join('');
}
const SUBS = {stat:statView, foodv:sub => backBtn() + foodView(), finv:sub => backBtn() + finView(), guide:guideView, admin:adminView, lesson:lessonView, meal:mealView, tx:txView, habits:habitsView, habit:habitView, br:brView, nu:nuView, fi:fiView, rules:rulesView, journal:journalView};

/* ================= onboarding ================= */
const NQ = QUIZ.length, OB = {res:NQ+1, br:NQ+2, hab:NQ+3, nu:NQ+4, fi:NQ+5, guide:NQ+6};
function onboardView(){
  const ob = ui.ob, st = ob.step, top = backBtn();
  if (st === OB.guide) return guideView();
  if (st === 0) return `<div class="ob"><div class="grow"><div class="hero-mark rv">LVL</div>
      <div class="hero-sub rv" style="--i:1">Семь характеристик.<br>Рутина и питание по часам.<br>Уроки, задания и учёт денег каждый день.</div></div>
      <button class="btn rv" style="--i:2" data-a="obStart">Создать персонажа</button></div>`;
  if (st <= NQ) { const q = QUIZ[st-1];
    return `<div class="ob">${top}<div class="progress"><i style="width:${(st-1)/NQ*100}%"></i></div>
      <div class="eyebrow rv">${SN[q[0]]} · <span class="num">${st} / ${NQ}</span></div><div class="q rv" style="--i:1">${q[1]}</div>
      <div class="card group rv" style="--i:2;margin-top:28px">${q[2].map((o,n) => `<button class="row opt ${ob.ans[st-1]===n?'sel':''}" data-a="ans" data-v="${n}"><div class="main">${o}</div></button>`).join('')}</div></div>`; }
  if (st === OB.res) return `<div class="ob">${top}<div class="eyebrow rv">Результат</div><div class="title rv" style="--i:1">Твой персонаж</div>
      <div class="card rv" style="--i:2">${radar()}<div class="rank-line"><div><b>${rankOf(avgOf())}</b><span>Ранг</span></div><div><b class="num" data-count="${Math.floor(avgOf())}" data-delay="500">000</b><span>Среднее</span></div></div></div>
      <div class="card rv" style="--i:3;margin-top:12px">${STATS.map((s,n) => `<div class="stat-row"><div class="top"><span>${s.n}</span><span class="v num" data-count="${Math.floor(S.stats[s.k])}" data-delay="${400+n*90}">000</span></div></div>`).join('')}</div>
      <div class="grow"></div><button class="btn rv" style="--i:4" data-a="obNext">Продолжить</button></div>`;
  if (st === OB.br) return `<div class="ob">${top}<div class="eyebrow rv">Интеллект</div><div class="title rv" style="--i:1">Что интересно?</div>
      <div class="rv" style="--i:2">${brChips()}</div><div class="foot rv" style="--i:3">Из этих тем будут ежедневные уроки с тестом. Выбери хотя бы одну.</div>
      <div class="grow"></div><button class="btn rv ${S.br.length?'':'dis'}" id="obBr" style="--i:4" data-a="obNext">Продолжить</button></div>`;
  if (st === OB.hab) return `<div class="ob">${top}<div class="eyebrow rv">Каждый день</div><div class="title rv" style="--i:1">Рутина</div>
      <div class="card group rv" style="--i:2">${habitRows(false)}</div>
      <div class="foot rv" style="--i:2">Привычки по времени отмечаются за час до и 10 минут после. Дни и свои привычки — в настройках.</div>
      <div class="grow"></div><button class="btn rv" style="--i:3" data-a="obNext">Продолжить</button></div>`;
  if (st === OB.nu) { if (!ui.nd) ui.nd = nuDraft();
    return `<div class="ob">${top}<div class="eyebrow rv">КБЖУ</div><div class="title rv">Питание</div>${nuForm()}
      <div class="rv" style="--i:6;margin-top:16px"><button class="btn" data-a="obNu">Продолжить</button><button class="link" data-a="obNuSkip">Без питания</button></div></div>`; }
  return `<div class="ob">${top}<div class="eyebrow rv">Учёт</div><div class="title rv">Финансы</div>${fiForm()}
      <div class="grow"></div><button class="btn rv" style="--i:3" data-a="obNext">Продолжить</button></div>`;
}

/* ================= actions ================= */
const num = id => { const v = parseFloat(String($(id).value).replace(',', '.')); return isFinite(v) && v >= 0 ? v : null; };
function act(a, v, el){
  if (Date.now() < (ui.tl||0)) return;
  const sub = cur(), H = id => S.habits.find(x => x.id === id);
  switch (a) {
    case 'back': back(); break;
    case 'tab': goTab(v); break;
    case 'open': if (v === 'nu') ui.nd = nuDraft(); push({t:v}); break;
    case 'closeNotice': ui.notice = null; hap.tap(); show({still:true}); break;

    /* onboarding */
    case 'obStart': ui.ob = {step:1, ans:[]}; hap.soft(); show(); break;
    case 'ans': {
      if (ui.lock) return; ui.lock = true; ui.ob.ans[ui.ob.step-1] = +v; hap.tap();
      document.querySelectorAll('.opt').forEach(b => b.classList.toggle('sel', b === el));
      setTimeout(() => { ui.lock = false; ui.ob.step++;
        if (ui.ob.step > NQ) { const keep = S; S = newCharacter(ui.ob.ans); if (keep) { S.br = keep.br; S.habits = keep.habits; S.fi = keep.fi; } hap.ok(); }
        show(); }, 280);
      break; }
    case 'obNext': if (ui.ob.step === OB.br && !S.br.length) return hap.bad(); ui.ob.step++; hap.soft(); show(); break;
    case 'obNu': { const t = calcNu(ui.nd); if (!t) return hap.bad(); S.nu = {...ui.nd, tg:t}; ui.ob.step++; hap.soft(); show(); break; }
    case 'obNuSkip': S.nu = null; ui.ob.step++; hap.tap(); show(); break;
    case 'enter': ui.ob = null; ui.nd = null; makeDay(true); save(); syncNow(); ui.tab = 'today'; renderTabs(); hap.ok(); show({fx:'push', o:[innerWidth/2, innerHeight-60]}); setTimeout(askWrite, 1600); break;

    /* today */
    case 'hDone': doneHabit(+v); break;
    case 'qDone': doneQuest(+v); break;
    case 'lesson': push({t:'lesson', qi:+v, ph:'read'}); break;
    case 'meal': push({t:'meal', mi:+v}); break;

    /* lesson */
    case 'lRead': sub.ph = 'read'; show({fx:'step'}); break;
    case 'lStart': { const q = S.day.q[sub.qi]; if (q.st !== null || q.att >= 2) return;
      q.att++; save(); const r = rng(q.i+':'+q.att+':'+Date.now());
      Object.assign(sub, {ph:'test', n:0, ok:0, ord:[0,1,2].map(() => shuffle([0,1,2], r))}); hap.soft(); show({fx:'step'}); break; }
    case 'lAns': {
      if (ui.lock) return; ui.lock = true;
      const right = v === '0'; el.classList.add(right ? 'ok' : 'bad');
      if (!right) { const c = document.querySelector('#view .opt[data-v="0"]'); c && c.classList.add('ok'); }
      right ? (sub.ok++, hap.ok()) : hap.bad();
      setTimeout(() => { ui.lock = false; if (cur() !== sub) return; sub.n++; sub.n >= 3 ? finishLesson() : show({fx:'step'}); }, 900);
      break; }

    /* food */
    case 'mPlan': { const T = mealT(S.day, S.day.m[sub.mi]); $('mk').value = T[0]; $('mp').value = T[1]; $('mf').value = T[2]; $('mc').value = T[3]; hap.tap(); break; }
    case 'mSave': { const m = S.day.m[sub.mi], p = num('mp'), f = num('mf'), c = num('mc'); let k = num('mk');
      if (p === null && f === null && c === null && k === null) return hap.bad();
      if (k === null) k = 4*(p||0) + 9*(f||0) + 4*(c||0);
      m.e = [Math.round(k), Math.round(p||0), Math.round(f||0), Math.round(c||0)];
      if (m.st === null) { const [a, b] = mwinOf(m.t), now = nowMin();
        if (now >= a && now <= b) { const g = gain('dis', XP.meal); add('dis', g); m.st = 'd'; m.v = g; toast('+'+fmtG(g)); ui.flash = 'm'+sub.mi; } else m.st = 'm'; }
      checkPlan(); save(); hap.ok(); ui.stack.pop(); show({fx:'pop', o:sub.o}); break; }
    case 'nuSet': { const [k, val] = v.split(':'), d = ui.nd; d[k] = (k === 'act' || k === 'n') ? +val : val;
      if (k === 'n') d.times = MEALS[d.n].t.slice();
      hap.tap(); const y = window.scrollY; show({still:true}); window.scrollTo(0, y); break; }
    case 'nuSave': { const t = calcNu(ui.nd); if (!t) return hap.bad(); S.nu = {...ui.nd, tg:t};
      if (!S.day.m.length) buildMeals(true); save(); hap.ok(); back(); break; }
    case 'nuOff': S.nu = null; S.day.m = []; save(); back(); break;

    /* finance */
    case 'txNew': push({t:'tx', inc:+v, cat:0}); setTimeout(() => { const i = $('txAmt'); i && i.focus(); }, 650); break;
    case 'txCat': sub.cat = +v; hap.tap(); document.querySelectorAll('[data-a="txCat"]').forEach(b => b.classList.toggle('on', b.dataset.v === v)); break;
    case 'txSave': { const amt = num('txAmt'); if (!amt) return hap.bad(); addTx(Math.round(amt*100)/100, sub.cat, sub.inc); ui.stack.pop(); show({fx:'pop', o:sub.o}); break; }
    case 'txDel': { const x = S.tx[+v]; if (!x) return;
      const go = ok => { if (!ok) return; const ym = ymdStr(x[0]).slice(0,7); if (S.fm[ym]) S.fm[ym][x[3] ? 0 : 1] = Math.max(0, S.fm[ym][x[3] ? 0 : 1] - x[1]);
        S.tx.splice(+v, 1); save(); hap.tap(); show({still:true}); };
      inTg && tg.showConfirm ? tg.showConfirm('Удалить операцию?', go) : go(confirm('Удалить операцию?')); break; }
    case 'finNone': markFin(); save(); show({still:true}); break;
    case 'fiCur': S.fi.cur = v; hap.tap(); if (!ui.ob) save(); document.querySelectorAll('[data-a="fiCur"]').forEach(b => b.classList.toggle('on', b.dataset.v === v)); break;

    /* habits & interests */
    case 'hOn': { const h = H(v); h.on = !h.on; el.classList.toggle('on', h.on); hap.tap(); if (!ui.ob) save(); break; }
    case 'hEdit': push({t:'habit', id:v}); break;
    case 'hNew': { const id = 'c'+Date.now().toString(36);
      S.habits.push({id, n:'', k:(v && SN[v]) ? v : 'dis', t:null, days:[0,1,2,3,4,5,6], on:true, c:1}); push({t:'habit', id});
      setTimeout(() => { const i = document.querySelector('#view .name'); i && i.focus(); }, 650); break; }
    case 'hTimed': { const h = H(sub.id); h.t = h.t ? null : '08:00'; hap.tap(); save(); show({still:true}); break; }
    case 'hDay': { const h = H(sub.id), d = +v, on = h.days.includes(d); if (on && h.days.length === 1) return;
      h.days = on ? h.days.filter(x => x !== d) : [...h.days, d]; el.classList.toggle('on', !on); hap.tap(); save(); break; }
    case 'hStat': { const h = H(sub.id); h.k = v; hap.tap(); save();
      document.querySelectorAll('[data-a="hStat"]').forEach(b => b.classList.toggle('on', b.dataset.v === v)); break; }
    case 'hDel': S.habits = S.habits.filter(x => x.id !== sub.id); save(); hap.bad(); back(); break;
    case 'brT': { const on = S.br.includes(v); if (on && S.br.length === 1 && !ui.ob) return hap.bad();
      S.br = on ? S.br.filter(x => x !== v) : [...S.br, v]; el.classList.toggle('on', !on); hap.tap();
      if (ui.ob) { const b = $('obBr'); b && b.classList.toggle('dis', !S.br.length); } else save(); break; }
    case 'qn': S.pn = Math.max(2, Math.min(3, pn() + (+v))); $('qn').textContent = S.pn; topUp(); hap.tap(); save(); break;
    case 'stat': push({t:'stat', k:v}); break;
    case 'aSel': { const [k, i] = v.split(':'); sub.sel = sub.sel && sub.sel[0] === k && sub.sel[1] === +i ? null : [k, +i]; hap.tap(); show({still:true}); break; }
    case 'aF': sub.f = v; hap.tap(); show({still:true}); break;
    case 'aReload': sub.data = null; sub.err = false; show({still:true}); break;
    case 'extra': {
      const k = v, tr = tierOf(S.stats[k]), used = S.day.q.filter(q => q.t === 'q' && q.k === k).map(q => q.i);
      const free = QUESTS[k][tr].map((_, i) => i).filter(i => !used.includes(i));
      if (!free.length || S.day.q.some(q => q.k === k && q.x)) return hap.bad();
      S.day.q.push({t:'q', k, r:tr, i:free[Math.floor(Math.random()*free.length)], st:null, x:1});
      save(); hap.ok(); show({still:true}); break; }
    case 'gNext': if ((ui.g || 0) < GUIDE.length - 1) { ui.g = (ui.g || 0) + 1; hap.tap(); show({fx:'step'}); } else act('gDone'); break;
    case 'gDone':
      if (ui.ob) { ui.g = 0; act('enter'); }
      else { ui.g = 0; ui.stack.pop(); hap.tap(); show({fx:'pop'}); }
      break;
    case 'pay': {
      if (ui.paying) return; ui.paying = true; el.classList.add('dis');
      const done = () => { ui.paying = false; el.classList.remove('dis'); };
      api('invoice').then(r => {
        tg.openInvoice(r.link, st => { done();
          if (st === 'paid') { hap.ok(); waitPaid(); }
          else if (st === 'failed') hap.bad(); });
      }).catch(() => { done(); hap.bad(); try { tg.showAlert('Не получилось открыть оплату. Попробуй ещё раз.'); } catch(e){} });
      break; }
    case 'invite': {
      if (!acc || !acc.bot) return hap.bad();
      const link = `https://t.me/${acc.bot}?start=ref_${acc.id}`;
      const url = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(`Прокачиваю жизнь как RPG в LVL. Заходи по ссылке — получишь +${acc.refDays} дня бесплатно.`);
      hap.tap(); try { tg.openTelegramLink(url); } catch(e){ window.open(url, '_blank'); } break; }
    case 'reset': {
      const go = ok => { if (!ok) return; wipe(); S = null; ui.stack = []; ui.notice = null; ui.nd = null; ui.ob = {step:0, ans:[]}; hap.bad(); show(); };
      inTg && tg.showConfirm ? tg.showConfirm('Сбросить весь прогресс?', go) : go(confirm('Сбросить весь прогресс?')); break; }
  }
}
function chg(c, v, el){
  if (c === 'hTime') { const h = S.habits.find(x => x.id === v); if (h && /^\d\d:\d\d$/.test(el.value)) { h.t = el.value; if (!ui.ob) save(); } }
  if (c === 'hName') { const h = S.habits.find(x => x.id === cur().id); if (h) { h.n = el.value.slice(0,28); saveSoon(); } }
  if (c === 'nuNum') { ui.nd[v] = el.value; $('nuRes').innerHTML = nuRes(ui.nd); }
  if (c === 'nuTime') { if (/^\d\d:\d\d$/.test(el.value)) ui.nd.times[+v] = el.value; }
  if (c === 'fiLim') { const n = parseFloat(el.value); S.fi.lim = isFinite(n) && n > 0 ? Math.round(n) : 0; if (!ui.ob) saveSoon(); }
}

/* ================= server: доступ, оплата, синхронизация =================
   Этот код приходит с сервера только при активном доступе (см. оболочку index.html и /api/app). */
let acc = window.__LVL_ACC || null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtMs = ms => new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long'}).format(new Date(ms));
const trialSoon = () => !!acc && !acc.admin && !(acc.paidUntil > Date.now()) && acc.until > Date.now() && acc.until - Date.now() < 36*3600e3;

async function api(path, body, ms = 8000){
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch('/api/' + path, {method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({initData: tg.initData, ...(body || {})}), signal: c.signal, keepalive: path === 'sync'});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
async function refreshAcc(){
  try { const r = await api('me'); if (r && r.ok) acc = r; } catch(e){}
  return acc;
}
// доступ кончился, пока приложение открыто — перезапуск, оболочка покажет оплату
function checkAccess(){ if (acc && !(acc.until > Date.now()) && !acc.admin) location.reload(); }
async function waitPaid(){
  for (let i = 0; i < 10; i++) {
    await refreshAcc();
    if (acc && acc.paidUntil > Date.now()) break;
    await sleep(1500);
  }
  if (acc && acc.paidUntil > Date.now()) toast('Подписка активна', true);
  if (!cur()) show({still:true});
}
// после пейвола: дни, когда приложение было закрыто, не штрафуются
function resumeAfterLock(){
  if (!S || !S.day || S.day.date === today()) return;
  S.day.h.forEach(h => { if (h.st === null) h.st = 'x'; });
  makeDay(false); save();
}
function askWrite(){
  try {
    const u = tg.initDataUnsafe && tg.initDataUnsafe.user;
    if (!u || u.allows_write_to_pm || !tg.requestWriteAccess || localStorage.getItem('lvl_wa')) return;
    localStorage.setItem('lvl_wa', '1'); tg.requestWriteAccess(() => {});
  } catch(e){}
}

function snapshot(){
  const d = S.day, hs = d.h.filter(x => x.st !== 'x'), ms = d.m.filter(x => x.st !== 'x');
  const total = hs.length + ms.length + d.q.length + 1;
  const left = hs.filter(x => x.st === null).length + ms.filter(x => x.st === null && !x.e).length + d.q.filter(x => x.st === null).length + (d.fl ? 0 : 1);
  const meal = (t, n, T) => ({n, t, kcal:T[0], p:T[1], f:T[2], c:T[3]});
  const meals = d.m.length ? d.m.map(m => meal(m.t, mealName(d, m), mealT(d, m)))
    : S.nu ? S.nu.times.map((t, i) => meal(t, MEALS[S.nu.n].n[i], mealT({nn:S.nu.n, nt:S.nu.tg}, {i}))) : [];
  let tz = 'UTC'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch(e){}
  return {tz, streak:S.streak, stats:S.stats,
    habits: S.habits.filter(h => h.on && h.n.trim()).map(h => ({id:h.id, n:h.n, t:h.t || null, k:h.k, d:h.days})),
    meals,
    day: {date:d.date, total, left,
      hl: d.h.filter(h => h.st === null).map(h => ({id:h.id, n:h.n, t:h.t, k:h.k, d:[]})),
      hd: d.h.filter(h => h.st === 'd').map(h => h.id),
      md: d.m.map((m, i) => m.e ? i : -1).filter(i => i >= 0)}};
}
let syncT;
function syncSoon(){ if (!inTg || !S || !S.day || ui.ob) return; clearTimeout(syncT); syncT = setTimeout(syncNow, 3000); }
function syncNow(){ clearTimeout(syncT); if (!inTg || !S || !S.day) return; api('sync', {snap: snapshot()}).catch(() => {}); }


/* ================= гайд: 4 шага при знакомстве ================= */
const GUIDE = [
  {t:'Твой персонаж', d:'Семь характеристик от 001 до 999. На вкладке «Персонаж» нажми на любую — там её задания и привычки.',
   svg:`<polygon class="gl" points="110,18 158,41 170,93 137,135 83,135 50,93 62,41"/><polygon class="gl" points="110,48 134,60 140,86 124,107 96,107 80,86 86,60"/>
        <polygon class="gf" points="110,30 150,52 150,90 122,118 92,112 70,86 82,52"/>`},
  {t:'Каждый день', d:'На вкладке «Сегодня» — рутина по часам, урок с тестом и по 2–3 задания на каждую характеристику. Сделал — нажми на кружок и получи опыт.',
   svg:`<rect class="gc" x="30" y="22" width="160" height="30" rx="8"/><rect class="gc" x="30" y="60" width="160" height="30" rx="8"/><rect class="gc" x="30" y="98" width="160" height="30" rx="8"/>
        <rect class="gt" x="42" y="33" width="70" height="8" rx="4"/><rect class="gt" x="42" y="71" width="90" height="8" rx="4"/><rect class="gt" x="42" y="109" width="60" height="8" rx="4"/>
        <circle class="gok" cx="172" cy="37" r="8"/><path class="gck" d="M168 37l3 3 5-6"/><circle class="go" cx="172" cy="75" r="8"/><circle class="go" cx="172" cy="113" r="8"/>`},
  {t:'Пропуски бьют', d:'Не отметил привычку вовремя или пропустил день — характеристики падают. Серия дней даёт до +25% опыта, а заморозка спасает серию.',
   svg:`<path class="gline" d="M30 50 L70 42 L105 46 L140 92 L190 100"/><circle class="gdot" cx="140" cy="92" r="5"/>
        <text class="gneg" x="150" y="80">−2</text><rect class="gt" x="30" y="122" width="160" height="4" rx="2"/>`},
  {t:'Бот напомнит', d:'Бот пришлёт напоминание перед привычкой и едой, а вечером — если день не закрыт. Первые дни бесплатно.',
   svg:`<rect class="gc" x="34" y="26" width="132" height="44" rx="14"/><rect class="gt" x="48" y="40" width="80" height="7" rx="3.5"/><rect class="gt" x="48" y="53" width="56" height="7" rx="3.5"/>
        <rect class="gc" x="64" y="82" width="122" height="38" rx="14"/><rect class="gt" x="78" y="96" width="70" height="7" rx="3.5"/><circle class="gok" cx="172" cy="100" r="6"/>`},
];
function guideView(){
  const g = ui.g || 0, s = GUIDE[g], last = g === GUIDE.length - 1;
  return `<div class="ob guide">${backBtn()}
    <div class="gart rv"><svg viewBox="0 0 220 150">${s.svg}</svg></div>
    <div class="eyebrow rv" style="--i:1;margin-top:28px">Шаг ${g+1} из ${GUIDE.length}</div>
    <div class="title rv" style="--i:1;margin-bottom:12px">${s.t}</div>
    <div class="hero-sub rv" style="--i:2;margin-top:0">${s.d}</div>
    <div class="grow"></div>
    <div class="dots rv" style="--i:3">${GUIDE.map((_, i) => `<i class="${i === g ? 'on' : ''}"></i>`).join('')}</div>
    <button class="btn rv" style="--i:3" data-a="gNext">${last ? 'Начать' : 'Дальше'}</button>
    ${last ? '' : '<button class="link rv" style="--i:3" data-a="gDone">Пропустить</button>'}</div>`;
}

/* ================= админка: видна только админу, данные отдаёт сервер после проверки ================= */
const EV = {signup:'Новый пользователь', pay:'Оплата', renew:'Продление', refund:'Возврат', expired:'Доступ закончился', block:'Заблокировал бота', support:'Обращение в поддержку'};
function adminLoad(sub){
  sub.loading = true;
  api('admin', {}, 15000).then(r => { sub.data = r; }).catch(() => { sub.err = true; })
    .finally(() => { sub.loading = false; if (cur() === sub) show({still:true}); });
}
function miniChart(sub, key, title, days){
  const vals = days.map(d => d[key] || 0), max = Math.max(1, ...vals), total = vals.reduce((a, b) => a + b, 0);
  const W = 300, H = 64, gap = 3, bw = (W - gap * (days.length - 1)) / days.length;
  const sel = sub.sel && sub.sel[0] === key ? sub.sel[1] : -1;
  const bars = vals.map((v, i) => { const h = v ? Math.max(3, v / max * H) : 0, x = i * (bw + gap);
    return `${h ? `<path class="mb ${sel === i ? 'sel' : ''}" d="M${x},${H} V${H-h+3} Q${x},${H-h} ${x+3},${H-h} H${x+bw-3} Q${x+bw},${H-h} ${x+bw},${H-h+3} V${H} Z"/>` : `<rect class="mz" x="${x}" y="${H-1}" width="${bw}" height="1"/>`}
      <rect class="hit" data-a="aSel" data-v="${key}:${i}" x="${x-gap/2}" y="0" width="${bw+gap}" height="${H}"/>`; }).join('');
  const head = sel >= 0 ? `${fmtDay(days[sel].d)} — <b class="num">${vals[sel]}</b>` : `14 дней — <b class="num">${total}</b>`;
  return `<div class="mc"><div class="mh"><span>${title}</span><span>${head}</span></div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${bars}</svg>
    <div class="mx"><span>${fmtDay(days[0].d)}</span><span>${fmtDay(days[days.length-1].d)}</span></div></div>`;
}
function adminView(sub){
  const head = `${backBtn()}<div class="rv"><div class="eyebrow">Только для тебя</div><div class="title">Админка</div></div>`;
  if (!sub.data && !sub.loading && !sub.err) adminLoad(sub);
  if (sub.err) return head + `<div class="empty">Не удалось загрузить</div><button class="btn sec" data-a="aReload">Повторить</button>`;
  if (!sub.data) return head + '<div class="empty">Загрузка…</div>';
  const D = sub.data, now = Date.now(), DAYm = 864e5;
  const st = u => (u.pu || 0) > now ? 'paid' : (u.te || 0) > now ? 'trial' : 'exp';
  const users = D.users.slice().sort((a, b) => b.cr - a.cr);
  const paid = users.filter(u => st(u) === 'paid').length, trial = users.filter(u => st(u) === 'trial').length;
  const ended = users.filter(u => (u.te || 0) <= now || u.pays).length, payers = users.filter(u => u.pays).length;
  const days = D.days.slice(-14), last30 = D.days.slice(-30);
  const stars = last30.reduce((a, d) => a + (d.stars || 0), 0);
  const kpi = (v, l, s) => `<div class="kpi"><b class="num">${v}</b><span>${l}</span>${s ? `<small>${s}</small>` : ''}</div>`;
  const f = sub.f || 'all';
  const soon = u => st(u) === 'trial' && u.te - now < DAYm;
  const list = users.filter(u => f === 'all' || (f === 'soon' ? soon(u) : st(u) === f)).slice(0, 100);
  const ago = t => !t ? 'не заходил' : now - t < DAYm ? 'был сегодня' : `был ${fmtMs(t)}`;
  const status = u => st(u) === 'paid' ? `<span class="pos">Платит</span> до ${fmtMs(u.pu)}` : st(u) === 'trial' ? `Пробный до ${fmtMs(u.te)}` : `<span class="neg">${u.pays ? 'Подписка кончилась' : 'Пробный кончился'}</span> ${fmtMs(Math.max(u.te || 0, u.pu || 0))}`;
  const F = [['all','Все',users.length],['trial','Пробный',trial],['soon','Кончается',users.filter(soon).length],['paid','Платят',paid],['exp','Истёк',users.length - paid - trial]];
  return head + `
    <div class="kpis rv" style="--i:1">
      ${kpi(users.length, 'Пользователей', `+${users.filter(u => now - u.cr < 7*DAYm).length} за 7 дней`)}
      ${kpi(days.length ? (days[days.length-1].dau || 0) : 0, 'Активны сегодня')}
      ${kpi(trial, 'На пробном')}
      ${kpi(paid, 'Платят')}
      ${kpi(ended ? Math.round(payers / ended * 100) + '%' : '—', 'Конверсия', `${payers} из ${ended} после пробного`)}
      ${kpi(fmtN(stars) + '⭐', 'За 30 дней', `≈ $${fmtN(stars * 0.013)} на вывод`)}</div>
    <div class="section rv" style="--i:2">По дням</div>
    <div class="card rv" style="--i:2;padding:4px 0">${miniChart(sub, 'signup', 'Новые', days)}${miniChart(sub, 'dau', 'Активные', days)}${miniChart(sub, 'pay', 'Оплаты', days)}</div>
    <div class="section rv" style="--i:3">Пользователи</div>
    <div class="chips rv" style="--i:3;flex-wrap:nowrap;overflow-x:auto;margin-bottom:8px">${F.map(([k, n, c]) => `<button class="chip ${f === k ? 'on' : ''}" style="flex:none;padding:8px 12px" data-a="aF" data-v="${k}">${n} <span class="num" style="opacity:.6">${c}</span></button>`).join('')}</div>
    <div class="card group rv" style="--i:4">${list.map(u => `<div class="row"><div class="main"><div>${esc(u.fn || 'Без имени')}${u.un ? ` <span style="color:var(--sec)">@${esc(u.un)}</span>` : ''}</div>
      <div class="sub">${status(u)} · ${ago(u.seen)}${u.refs ? ` · пригласил ${u.refs}` : ''}${u.ref ? ' · по приглашению' : ''}${u.blk ? ' · <span class="neg">бот заблокирован</span>' : ''}</div></div>
      <div class="val num">${u.avg ? pad3(u.avg) : ''}</div></div>`).join('') || '<div class="row"><div class="main" style="color:var(--sec)">Пусто</div></div>'}</div>
    <div class="section rv" style="--i:5">События</div>
    <div class="card group rv" style="--i:5">${D.events.map(e => `<div class="row"><div class="main"><div>${EV[e.t] || e.t}${e.amount ? ` · ${e.amount}⭐` : ''}${e.ref ? ' · по приглашению' : ''}</div>
      <div class="sub">${esc(e.fn || '')}${e.un ? ' @' + esc(e.un) : ''} · ${new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}).format(new Date(e.at))}</div></div></div>`).join('') || '<div class="row"><div class="main" style="color:var(--sec)">Пока ничего</div></div>'}</div>
    <div class="foot c">Обновлено ${new Intl.DateTimeFormat('ru-RU', {hour:'2-digit', minute:'2-digit'}).format(new Date(D.at))} · <span data-a="aReload" style="text-decoration:underline">обновить</span></div>`;
}


/* ================= boot ================= */
try { tg.BackButton.onClick(back); } catch(e){}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { syncNow(); return; }
  tick(); refreshAcc().then(checkAccess);
});
setInterval(tick, 20000);
setInterval(checkAccess, 60000);

load().then(async st => {
  await sleep(Math.max(0, 1350 - performance.now()));
  S = st;
  if (!S) ui.ob = {step:0, ans:[]};
  else {
    if (window.__LVL_UNLOCKED) resumeAfterLock();
    renderTabs(); if (sweep() || ui.notice) setTimeout(hap.bad, 800); save(); syncNow();
  }
  const sp = $('splash'); if (sp) { sp.classList.add('out'); setTimeout(() => sp.remove(), 750); }
  if (S && acc && acc.admin && new URLSearchParams(location.search).get('admin')) ui.stack = [{t:'admin', o:[innerWidth/2, innerHeight/2]}];
  setTimeout(() => show({fx:'step'}), sp ? 150 : 0);
  if (S) setTimeout(askWrite, 2500);
});
