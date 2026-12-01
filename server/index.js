// LVL — серверная часть. Одна функция обслуживает все /api/* маршруты.
// Зависимостей нет: Redis (Upstash REST) и Telegram Bot API — через fetch.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { radarPng } = require('./card');

const TOKEN = process.env.BOT_TOKEN || '';
const R_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const R_TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const CRON_SECRET = process.env.CRON_SECRET || '';
const APP = (process.env.APP_URL || 'https://lvl-miniapp.vercel.app').replace(/\/$/, '');

const PRICE = 200;            // звёзд в месяц
const TRIAL_DAYS = 3;
const REF_DAYS = 3;           // бонус за приглашение — обоим
const DAY = 864e5;
const PERIOD = 2592000;       // 30 дней, единственный период подписки в Telegram

const STAT_TZ = 'Asia/Bishkek';   // по этому поясу считаются сутки в статистике
let appCode = null;               // код приложения: отдаётся только тем, у кого есть доступ
const getAppCode = () => appCode || (appCode = fs.readFileSync(path.join(__dirname, 'app.bundle.js'), 'utf8'));

const WH_SECRET = crypto.createHash('sha256').update('lvl-webhook:' + TOKEN).digest('hex').slice(0, 48);

/* ---------- Redis ---------- */
async function redis(cmd) {
  const r = await fetch(R_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + R_TOK, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error('redis: ' + j.error);
  return j.result;
}
async function pipeline(cmds) {
  if (!cmds.length) return [];
  const r = await fetch(R_URL + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + R_TOK, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  const j = await r.json();
  return j.map(x => x.result);
}
const parse = s => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
const getJ = async k => parse(await redis(['GET', k]));
const setJ = (k, v) => redis(['SET', k, JSON.stringify(v)]);

// u:<id> — профиль, доступ, рефералы (пишут регистрация, оплата, рефералка)
// p:<id> — снимок из приложения для напоминаний (пишет только /api/sync)
// s:<id> — что уже отправлено (пишет только таймер)
const getUser = id => getJ('u:' + id);
async function saveUser(u) { await pipeline([['SET', 'u:' + u.id, JSON.stringify(u)], ['SADD', 'users', String(u.id)]]); }

/* ---------- учёт: события и счётчики по дням ---------- */
const dayKey = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: STAT_TZ }).format(new Date(now));
function evCmds(type, u, extra, now = Date.now()) {
  const ev = { t: type, at: now, id: u.id, fn: u.fn || '', un: u.un || '', ...(extra || {}) };
  const c = [['LPUSH', 'ev', JSON.stringify(ev)], ['LTRIM', 'ev', '0', '299'], ['HINCRBY', 'd:' + dayKey(now), type, '1']];
  if (extra && extra.amount) c.push(['HINCRBY', 'd:' + dayKey(now), 'stars', String(extra.amount)]);
  return c;
}
const logEv = (type, u, extra) => pipeline(evCmds(type, u, extra)).catch(() => {});
const seenCmds = (id, now = Date.now()) => [['HSET', 'seen', String(id), String(now)], ['SADD', 'dau:' + dayKey(now), String(id)], ['EXPIRE', 'dau:' + dayKey(now), String(45 * 86400)]];
const isAdmin = async id => String(await redis(['GET', 'admin'])) === String(id);

/* ---------- Telegram ---------- */
async function tg(method, params) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params || {}) });
  const j = await r.json();
  if (!j.ok) { const e = new Error(method + ': ' + j.description); e.code = j.error_code; throw e; }
  return j.result;
}
async function tgPhoto(chat, png, caption, markup) {
  const fd = new FormData();
  fd.append('chat_id', String(chat));
  fd.append('photo', new Blob([png], { type: 'image/png' }), 'lvl.png');
  fd.append('caption', caption); fd.append('parse_mode', 'HTML');
  if (markup) fd.append('reply_markup', JSON.stringify(markup));
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendPhoto`, { method: 'POST', body: fd });
  const j = await r.json();
  if (!j.ok) { const e = new Error('sendPhoto: ' + j.description); e.code = j.error_code; throw e; }
  return j.result;
}
const send = (chat, text, kb) => tg('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(kb ? { reply_markup: kb } : {}) });

let botName = null;
async function botUsername() {
  if (botName) return botName;
  botName = await redis(['GET', 'bot:username']);
  if (!botName) { botName = (await tg('getMe')).username; await redis(['SET', 'bot:username', botName]); }
  return botName;
}

/* ---------- helpers ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const validTz = tz => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch (e) { return false; } };
const fmtDate = (ms, tz) => new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: validTz(tz) ? tz : 'UTC' }).format(new Date(ms));
const z = n => String(n).padStart(2, '0');
const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const fmtMin = m => z(Math.floor(((m % 1440) + 1440) % 1440 / 60)) + ':' + z(((m % 60) + 60) % 60);
function localNow(tz, now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: validTz(tz) ? tz : 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date(now)).map(p => [p.type, p.value]));
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, min: (+parts.hour) * 60 + (+parts.minute), wd };
}
const openKb = (text = 'Открыть LVL') => ({ inline_keyboard: [[{ text, web_app: { url: APP } }]] });

function access(u, now = Date.now(), admin = false) {
  const until = admin ? now + 3650 * DAY : Math.max(u.te || 0, u.pu || 0);
  return { admin, active: now < until, trialEnd: u.te || 0, paidUntil: u.pu || 0, sub: !!u.sub, until, refs: u.refs || 0, price: PRICE, trialDays: TRIAL_DAYS, refDays: REF_DAYS };
}

/* ---------- initData из мини-аппа ---------- */
function checkInit(initData) {
  if (!initData || typeof initData !== 'string' || !TOKEN) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get('hash'); if (!hash) return null;
  p.delete('hash');
  const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => k + '=' + v).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  const h = crypto.createHmac('sha256', secret).update(dcs).digest('hex');
  if (h.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(h), Buffer.from(hash))) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 7 * 86400) return null;
  const user = parse(p.get('user'));
  if (!user || !user.id) return null;
  return { user, start: p.get('start_param') || '' };
}

/* ---------- пользователи и рефералка ---------- */
async function ensureUser(tu, start) {
  const now = Date.now();
  let u = await getUser(tu.id), isNew = false, refBonus = false;
  if (!u) {
    isNew = true;
    u = { id: tu.id, fn: tu.first_name || '', un: tu.username || '', cr: now, te: now + TRIAL_DAYS * DAY, pu: 0, sub: false, ref: null, refs: 0 };
    const m = /^ref_(\d+)$/.exec(start || '');
    if (m && Number(m[1]) !== tu.id) {
      const r = await getUser(Number(m[1]));
      if (r) {
        u.ref = r.id; u.te += REF_DAYS * DAY; refBonus = true;
        r.te = Math.max(r.te || 0, now) + REF_DAYS * DAY; r.refs = (r.refs || 0) + 1;
        await saveUser(r);
        send(r.id, `<b>+${REF_DAYS} дня бесплатно</b>\n${esc(u.fn || 'Друг')} пришёл по твоему приглашению. Доступ продлён до ${fmtDate(Math.max(r.te, r.pu || 0), (await getJ('p:' + r.id) || {}).tz)}.`, openKb()).catch(() => {});
        await pipeline([['DEL', 's:' + r.id + ':exp']]);
      }
    }
  } else if (u.fn !== (tu.first_name || u.fn) || u.un !== (tu.username || '')) {
    u.fn = tu.first_name || u.fn; u.un = tu.username || '';
  } else return { u, isNew, refBonus };
  await saveUser(u);
  if (isNew) await logEv('signup', u, u.ref ? { ref: u.ref } : null);
  return { u, isNew, refBonus };
}

async function invoiceLink(uid) {
  return tg('createInvoiceLink', {
    title: 'LVL · подписка',
    description: 'Полный доступ на 30 дней: рутина, питание, финансы, уроки и напоминания. Продлевается раз в месяц, отменить можно в любой момент.',
    payload: 'sub:' + uid, currency: 'XTR', prices: [{ label: 'Месяц LVL', amount: PRICE }], subscription_period: PERIOD,
  });
}

/* ---------- сообщения бота ---------- */
function accessLine(u, tz) {
  const a = access(u);
  if (a.active && u.pu && u.pu >= u.te) return `Подписка активна до ${fmtDate(u.pu, tz)}.`;
  if (a.active) return `Бесплатно до ${fmtDate(a.until, tz)}, дальше ${PRICE}⭐ в месяц.`;
  return `Пробный период закончился. Подписка — ${PRICE}⭐ в месяц.`;
}
async function welcome(u, refBonus) {
  const tz = (await getJ('p:' + u.id) || {}).tz;
  const a = access(u);
  const cap = `<b>LVL</b> — прокачка реальной жизни.\n\n` +
    `Семь характеристик от 001 до 999. Рутина по часам, питание, финансы и уроки с тестами. Сделал — растёшь. Пропустил — теряешь очки.\n\n` +
    accessLine(u, tz) + (refBonus ? `\nТы пришёл по приглашению: +${REF_DAYS} дня к пробному периоду.` : '');
  const kb = [[{ text: 'Открыть LVL', web_app: { url: APP } }]];
  if (!a.active) kb.push([{ text: `Оформить за ${PRICE}⭐`, callback_data: 'pay' }]);
  kb.push([{ text: 'Мой персонаж', callback_data: 'me' }, { text: 'Пригласить друга', callback_data: 'invite' }]);
  const fid = await redis(['GET', 'intro:fid']);
  try {
    const m = await tg('sendAnimation', { chat_id: u.id, animation: fid || APP + '/intro.mp4', caption: cap, parse_mode: 'HTML', reply_markup: { inline_keyboard: kb } });
    if (!fid && m.animation) await redis(['SET', 'intro:fid', m.animation.file_id]);
  } catch (e) {
    if (fid) await redis(['DEL', 'intro:fid']);
    await send(u.id, cap, { inline_keyboard: kb });
  }
}

const STAT = [['str', 'Сила'], ['end', 'Выносливость'], ['int', 'Интеллект'], ['dis', 'Дисциплина'], ['cha', 'Харизма'], ['spi', 'Дух'], ['fin', 'Финансы']];
const rankOf = a => a < 150 ? 'E' : a < 300 ? 'D' : a < 450 ? 'C' : a < 600 ? 'B' : a < 800 ? 'A' : 'S';
async function card(uid) {
  const p = await getJ('p:' + uid);
  if (!p || !p.stats) return send(uid, 'Персонаж ещё не создан. Открой LVL и пройди тест — займёт пару минут.', openKb());
  const vals = STAT.map(([k]) => Math.max(1, Math.min(999, Number(p.stats[k]) || 1)));
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const bar = v => { const n = Math.round(v / 999 * 10); return '▰'.repeat(n) + '▱'.repeat(10 - n); };
  const lines = STAT.map(([, n], i) => `${n.padEnd(12)} ${bar(vals[i])} ${String(Math.floor(vals[i])).padStart(3, '0')}`).join('\n');
  const cap = `<b>Ранг ${rankOf(avg)}</b> · среднее ${String(Math.floor(avg)).padStart(3, '0')}\nСерия: ${p.streak || 0} дн.\n\n<pre>${esc(lines)}</pre>`;
  const png = radarPng(vals.map(v => v / 999));
  return tgPhoto(uid, png, cap, openKb());
}
async function invite(uid) {
  const link = `https://t.me/${await botUsername()}?start=ref_${uid}`;
  const u = await getUser(uid);
  const share = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(`Прокачиваю жизнь как RPG в LVL. Заходи по ссылке — получишь +${REF_DAYS} дня бесплатно.`);
  return send(uid, `<b>Приглашай друзей</b>\nЗа каждого нового друга — +${REF_DAYS} дня бесплатно тебе и ему.\n\nТвоя ссылка:\n${link}\n\nПриглашено: ${(u && u.refs) || 0}`,
    { inline_keyboard: [[{ text: 'Отправить другу', url: share }]] });
}
async function payMsg(uid) {
  const link = await invoiceLink(uid);
  return send(uid, `<b>Подписка LVL</b>\n${PRICE}⭐ в месяц. Полный доступ к приложению и напоминаниям. Списывается раз в 30 дней, отменить можно в любой момент.`,
    { inline_keyboard: [[{ text: `Оплатить ${PRICE}⭐`, url: link }]] });
}

/* ---------- вебхук ---------- */
async function onUpdate(up) {
  if (up.pre_checkout_query) {
    const q = up.pre_checkout_query;
    const ok = q.currency === 'XTR' && q.total_amount === PRICE && /^sub:\d+$/.test(q.invoice_payload || '');
    return tg('answerPreCheckoutQuery', ok ? { pre_checkout_query_id: q.id, ok: true } : { pre_checkout_query_id: q.id, ok: false, error_message: 'Счёт устарел. Открой оплату заново.' });
  }
  if (up.callback_query) {
    const c = up.callback_query, uid = c.from.id;
    await tg('answerCallbackQuery', { callback_query_id: c.id }).catch(() => {});
    if (c.data === 'pay') return payMsg(uid);
    if (c.data === 'me') return card(uid);
    if (c.data === 'invite') return invite(uid);
    return;
  }
  const m = up.message;
  if (!m || !m.from || m.chat.type !== 'private') return;
  const uid = m.from.id, text = m.text || '';

  if (m.successful_payment) {
    const sp = m.successful_payment;
    const { u } = await ensureUser(m.from, '');
    const exp = sp.subscription_expiration_date ? sp.subscription_expiration_date * 1000 : Math.max(u.pu || 0, Date.now()) + 30 * DAY;
    u.pu = Math.max(u.pu || 0, exp); u.sub = !!sp.subscription_expiration_date; u.pays = (u.pays || 0) + 1; u.last = sp.telegram_payment_charge_id;
    await saveUser(u);
    await pipeline([['DEL', 's:' + uid + ':exp'], ['INCR', 'stat:pays'], ...evCmds(sp.is_recurring && !sp.is_first_recurring ? 'renew' : 'pay', u, { amount: sp.total_amount })]);
    const tz = (await getJ('p:' + uid) || {}).tz;
    await send(uid, `<b>Оплата прошла</b>\nДоступ открыт до ${fmtDate(u.pu, tz)}. Подписка продлится сама через 30 дней.`, openKb('Продолжить'));
    const admin = await redis(['GET', 'admin']);
    if (admin) send(admin, `Оплата ${sp.total_amount}⭐ · ${esc(u.fn)}${u.un ? ' @' + esc(u.un) : ''} · ${uid}${sp.is_recurring && !sp.is_first_recurring ? ' · продление' : ''}`).catch(() => {});
    return;
  }
  if (m.refunded_payment) {
    const u = await getUser(uid);
    if (u) { u.pu = Date.now(); u.sub = false; await saveUser(u); await logEv('refund', u); }
    return;
  }

  const admin = await redis(['GET', 'admin']);
  // ответ админа пользователю: реплай на пересланное обращение
  if (admin && Number(admin) === uid && m.reply_to_message) {
    const target = await redis(['GET', 'sup:' + m.reply_to_message.message_id]);
    if (target) {
      if (text) await send(target, `<b>Ответ поддержки</b>\n${esc(text)}`);
      else await tg('copyMessage', { chat_id: Number(target), from_chat_id: uid, message_id: m.message_id });
      return send(uid, 'Отправлено.');
    }
  }

  const cmd = (text.match(/^\/(\w+)/) || [])[1];
  if (cmd === 'start') {
    const { u, refBonus } = await ensureUser(m.from, text.split(/\s+/)[1] || '');
    return welcome(u, refBonus);
  }
  if (cmd === 'me') return card(uid);
  if (cmd === 'invite') return invite(uid);
  if (cmd === 'subscribe') return payMsg(uid);
  if (cmd === 'support' || cmd === 'paysupport') {
    await redis(['SET', 'supmode:' + uid, '1', 'EX', 3600]);
    return send(uid, cmd === 'paysupport'
      ? 'Вопрос по оплате? Опиши проблему одним сообщением. Если подписка не открыла доступ или списание ошибочное, разберёмся и при необходимости вернём звёзды.'
      : 'Напиши одним сообщением, что случилось или что улучшить. Передам разработчику, ответ придёт сюда.');
  }
  if (cmd === 'admin') {
    const ok = await redis(['SET', 'admin', String(uid), 'NX']);
    const mine = ok || Number(admin) === uid;
    return send(uid, ok ? 'Готово, ты админ. Обращения в поддержку приходят тебе — отвечай реплаем. Статистика — по кнопке ниже или в приложении: Настройки → Админка.' : (mine ? 'Ты уже админ.' : 'Админ уже назначен.'),
      mine ? { inline_keyboard: [[{ text: 'Открыть админку', web_app: { url: APP + '/?admin=1' } }]] } : undefined);
  }
  if (cmd === 'stats' && admin && Number(admin) === uid) {
    const ids = await redis(['SMEMBERS', 'users']);
    const users = ids.length ? (await redis(['MGET', ...ids.map(i => 'u:' + i)])).map(parse).filter(Boolean) : [];
    const now = Date.now();
    const paid = users.filter(u => (u.pu || 0) > now).length, trial = users.filter(u => (u.pu || 0) <= now && (u.te || 0) > now).length;
    const day = users.filter(u => now - (u.cr || 0) < DAY).length;
    return send(uid, `<b>Статистика</b>\nВсего: ${users.length}\nЗа сутки: ${day}\nНа пробном: ${trial}\nПлатят: ${paid}\nОплат всего: ${Number(await redis(['GET', 'stat:pays'])) || 0}\nПо приглашениям: ${users.filter(u => u.ref).length}`);
  }
  if (!cmd && await redis(['GET', 'supmode:' + uid])) {
    await redis(['DEL', 'supmode:' + uid]);
    if (!admin) return send(uid, 'Поддержка ещё не подключена, попробуй позже.');
    const head = await send(admin, `<b>Обращение</b> · ${esc(m.from.first_name || '')}${m.from.username ? ' @' + esc(m.from.username) : ''} · ${uid}\n${text ? esc(text) : '(вложение ниже)'}\n\nОтветь реплаем на это сообщение.`);
    const cmds = [['SET', 'sup:' + head.message_id, String(uid), 'EX', 2592000]];
    if (!text) { const cp = await tg('copyMessage', { chat_id: Number(admin), from_chat_id: uid, message_id: m.message_id }); cmds.push(['SET', 'sup:' + cp.message_id, String(uid), 'EX', 2592000]); }
    await pipeline(cmds);
    logEv('support', { id: uid, fn: m.from.first_name, un: m.from.username });
    return send(uid, 'Передал. Ответ придёт сюда.');
  }
  return send(uid, 'Всё управление — в приложении. Команды: /me — персонаж, /invite — пригласить друга, /support — написать разработчику.', openKb());
}

/* ---------- напоминания (вызывается внешним таймером каждые 1–5 минут) ---------- */
const STAT_NAME = Object.fromEntries(STAT);
async function runCron(now = Date.now()) {
  const ids = await redis(['SMEMBERS', 'users']);
  let sent = 0, checked = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const res = await pipeline([['MGET', ...chunk.map(x => 'u:' + x)], ['MGET', ...chunk.map(x => 'p:' + x)], ['MGET', ...chunk.map(x => 's:' + x)], ['MGET', ...chunk.map(x => 's:' + x + ':exp')], ['MGET', ...chunk.map(x => 's:' + x + ':w')]]);
    const writes = [];
    for (let j = 0; j < chunk.length; j++) {
      const u = parse(res[0][j]), p = parse(res[1][j]); let s = parse(res[2][j]); const expSent = !!res[3][j];
      const warnSent = u && res[4][j] === String(u.te);
      if (!u || u.blk || !p || !p.tz) continue;
      checked++;
      const L = localNow(p.tz, now);
      if (!s || s.d !== L.date) s = { d: L.date, k: [] };
      const before = s.k.length;
      const jobs = plan(u, p, L, now, expSent, warnSent);
      for (const job of jobs) {
        if (s.k.includes(job.key)) continue;
        try { await send(u.id, job.text, job.kb || openKb()); sent++; }
        catch (e) { if (e.code === 403) { u.blk = true; writes.push(['SET', 'u:' + u.id, JSON.stringify(u)], ...evCmds('block', u, null, now)); break; } continue; }
        s.k.push(job.key);
        if (job.key === 'exp') writes.push(['SET', 's:' + u.id + ':exp', '1'], ...evCmds('expired', u, null, now));
        if (job.key === 'warn') writes.push(['SET', 's:' + u.id + ':w', String(u.te), 'EX', 7 * 86400]);
      }
      if (s.k.length !== before) writes.push(['SET', 's:' + u.id, JSON.stringify(s), 'EX', 3 * 86400]);
    }
    await pipeline(writes);
  }
  return { users: ids.length, checked, sent };
}

// Список того, что пора отправить пользователю прямо сейчас. Окно — 15 минут, дубли отсекаются ключами.
function plan(u, p, L, now, expSent, warnSent) {
  const jobs = [], a = access(u, now);
  const at = (key, min, text, kb) => { if (L.min >= min && L.min < min + 15) jobs.push({ key, text, kb }); };
  const day = p.day && p.day.date === L.date ? p.day : null;

  if (!a.active) {
    if (!expSent && L.min >= 600 && L.min < 1290)
      jobs.push({ key: 'exp', text: `<b>${u.pu ? 'Подписка закончилась' : 'Пробный период закончился'}</b>\nПерсонаж и прогресс сохранены. Чтобы продолжить прокачку, оформи подписку — ${PRICE}⭐ в месяц. Или пригласи друга: +${REF_DAYS} дня бесплатно.`,
        kb: { inline_keyboard: [[{ text: `Оформить за ${PRICE}⭐`, callback_data: 'pay' }], [{ text: 'Пригласить друга', callback_data: 'invite' }]] } });
    return jobs;
  }
  // за сутки до конца пробного (если не платит)
  if (!warnSent && !(u.pu > now) && u.te - now < 20 * 3600e3 && L.min >= 600 && L.min < 1290)
    jobs.push({ key: 'warn', text: `<b>Пробный период заканчивается ${fmtDate(u.te, p.tz)}</b>\nДальше — ${PRICE}⭐ в месяц. Оформи заранее, чтобы не потерять серию.`,
      kb: { inline_keyboard: [[{ text: `Оформить за ${PRICE}⭐`, callback_data: 'pay' }], [{ text: 'Открыть LVL', web_app: { url: APP } }]] } });

  // привычки по времени: за 10 минут
  const habits = day ? (day.hl || []) : (p.habits || []).filter(h => (h.d || []).includes(L.wd));
  for (const h of habits) {
    if (!h.t || (day && (day.hd || []).includes(h.id))) continue;
    const t = toMin(h.t);
    at('h:' + h.id, t - 10, `<b>${esc(h.n)} в ${h.t}</b>\nОтметить можно до ${fmtMin(t + 10)}. Не успеешь — минус к характеристике «${STAT_NAME[h.k] || 'Дисциплина'}».`);
  }
  // приёмы пищи: когда открывается окно
  for (const [i, ml] of (p.meals || []).entries()) {
    if (day && (day.md || []).includes(i)) continue;
    const t = toMin(ml.t);
    at('m:' + i, t - 60, `<b>${esc(ml.n)}</b> — можно вносить до ${fmtMin(t + 120)}\nЦель: ${ml.kcal} ккал${ml.p ? ` · Б ${ml.p} · Ж ${ml.f} · У ${ml.c}` : ''}.`);
  }
  // утренний план, 08:00
  if (!day) {
    const list = (p.habits || []).filter(h => (h.d || []).includes(L.wd)).sort((x, y) => (x.t ? toMin(x.t) : 720) - (y.t ? toMin(y.t) : 720))
      .map(h => `• ${esc(h.n)}${h.t ? ' — ' + h.t : ''}`).join('\n');
    at('am', 480, `<b>Доброе утро</b>${p.streak ? ` · серия ${p.streak} дн.` : ''}\n\n${list ? 'Рутина на сегодня:\n' + list + '\n\n' : ''}Урок и задания дня уже ждут.`);
  }
  // вечерний пинок, 21:00
  if (!day) at('pm', 1260, `<b>Сегодня ты ещё не заходил</b>\nДень без отметок — минус ко всем характеристикам${p.streak ? ` и конец серии в ${p.streak} дн.` : ''}. Время ещё есть.`);
  else if (day.left > 0) at('pm', 1260, `<b>Осталось ${day.left} из ${day.total}</b>\n${p.streak ? `Серия ${p.streak} дн. под угрозой. ` : ''}Добей день до полуночи.`);
  return jobs;
}

/* ---------- данные для админки ---------- */
const pairs = a => { const o = {}; if (Array.isArray(a)) for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; else if (a) Object.assign(o, a); return o; };
async function adminData(now = Date.now()) {
  const ids = await redis(['SMEMBERS', 'users']);
  const dates = []; for (let i = 29; i >= 0; i--) dates.push(dayKey(now - i * DAY));
  const res = await pipeline([
    ids.length ? ['MGET', ...ids.map(i => 'u:' + i)] : ['PING'], ids.length ? ['MGET', ...ids.map(i => 'p:' + i)] : ['PING'],
    ['HGETALL', 'seen'], ['LRANGE', 'ev', '0', '59'],
    ...dates.map(d => ['HGETALL', 'd:' + d]), ...dates.map(d => ['SCARD', 'dau:' + d])]);
  const seen = pairs(res[2]);
  const users = ids.map((id, i) => {
    const u = parse(res[0][i]); if (!u) return null;
    const p = parse(res[1][i]);
    const avg = p && p.stats ? Math.floor(STAT.reduce((a, [k]) => a + (p.stats[k] || 0), 0) / STAT.length) : 0;
    return { id: u.id, fn: u.fn, un: u.un, cr: u.cr, te: u.te, pu: u.pu || 0, sub: !!u.sub, pays: u.pays || 0, ref: u.ref || null, refs: u.refs || 0, blk: !!u.blk, seen: Number(seen[id]) || 0, avg };
  }).filter(Boolean);
  const days = dates.map((d, i) => { const h = pairs(res[4 + i]);
    return { d, signup: Number(h.signup) || 0, pay: (Number(h.pay) || 0) + (Number(h.renew) || 0), stars: Number(h.stars) || 0, dau: Number(res[4 + dates.length + i]) || 0 }; });
  return { at: now, users, days, events: (res[3] || []).map(parse).filter(Boolean) };
}

/* ---------- установка бота ---------- */
async function setup() {
  const out = {};
  out.webhook = await tg('setWebhook', { url: APP + '/api/bot', secret_token: WH_SECRET, allowed_updates: ['message', 'callback_query', 'pre_checkout_query'], drop_pending_updates: true });
  out.menu = await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'LVL', web_app: { url: APP } } });
  out.commands = await tg('setMyCommands', { commands: [
    { command: 'start', description: 'Открыть LVL' }, { command: 'me', description: 'Мой персонаж' },
    { command: 'invite', description: `Пригласить друга (+${REF_DAYS} дня)` }, { command: 'subscribe', description: 'Подписка' },
    { command: 'support', description: 'Написать разработчику' }, { command: 'paysupport', description: 'Вопрос по оплате' }] });
  out.desc = await tg('setMyDescription', { description: `LVL — прокачка реальной жизни как в RPG. Семь характеристик, рутина по часам, питание, финансы и уроки с тестами. ${TRIAL_DAYS} дня бесплатно.` });
  out.short = await tg('setMyShortDescription', { short_description: 'Прокачка реальной жизни как в RPG' });
  out.bot = await botUsername();
  return out;
}

/* ---------- HTTP ---------- */
async function readBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  const chunks = []; for await (const c of req) chunks.push(c);
  return parse(Buffer.concat(chunks).toString('utf8')) || {};
}
function json(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
const keyOk = (url) => CRON_SECRET && url.searchParams.get('key') === CRON_SECRET;

function cleanSnap(s) {
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const time = t => (/^\d\d:\d\d$/.test(t || '') ? t : null);
  const nums = o => Object.fromEntries(STAT.map(([k]) => [k, Math.max(0, Math.min(999, Number((o || {})[k]) || 0))]));
  const hab = h => ({ id: str(h.id, 16), n: str(h.n, 40), t: time(h.t), k: str(h.k, 3), d: (Array.isArray(h.d) ? h.d : []).filter(x => x >= 0 && x <= 6).slice(0, 7) });
  const d = s.day || null;
  return {
    tz: validTz(s.tz) ? s.tz : 'UTC', streak: Math.max(0, Number(s.streak) || 0), stats: nums(s.stats),
    habits: (Array.isArray(s.habits) ? s.habits : []).slice(0, 16).map(hab),
    meals: (Array.isArray(s.meals) ? s.meals : []).slice(0, 6).map(m => ({ n: str(m.n, 20), t: time(m.t) || '12:00', kcal: Number(m.kcal) || 0, p: Number(m.p) || 0, f: Number(m.f) || 0, c: Number(m.c) || 0 })),
    day: d && /^\d{4}-\d\d-\d\d$/.test(d.date || '') ? {
      date: d.date, total: Number(d.total) || 0, left: Number(d.left) || 0,
      hl: (Array.isArray(d.hl) ? d.hl : []).slice(0, 16).map(hab), hd: (Array.isArray(d.hd) ? d.hd : []).slice(0, 16).map(x => str(x, 16)),
      md: (Array.isArray(d.md) ? d.md : []).filter(x => x >= 0 && x < 6),
    } : null,
    at: Date.now(),
  };
}

module.exports = async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const route = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  try {
    if (!TOKEN || !R_URL) return json(res, 503, { error: 'not configured', token: !!TOKEN, redis: !!R_URL });

    if (route === 'bot') {
      if (req.headers['x-telegram-bot-api-secret-token'] !== WH_SECRET) return json(res, 401, { error: 'bad secret' });
      const up = await readBody(req);
      try { await onUpdate(up); } catch (e) { console.error('update', e); }
      return json(res, 200, { ok: true });   // всегда 200, иначе Telegram будет повторять
    }
    if (route === 'info') return json(res, 200, { bot: await botUsername(), price: PRICE, trialDays: TRIAL_DAYS, refDays: REF_DAYS });
    if (route === 'cron') { if (!keyOk(url)) return json(res, 401, { error: 'bad key' }); return json(res, 200, await runCron()); }
    if (route === 'setup') { if (!keyOk(url)) return json(res, 401, { error: 'bad key' }); return json(res, 200, await setup()); }

    if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
    const body = await readBody(req);
    const auth = checkInit(body.initData);
    if (!auth) return json(res, 401, { error: 'bad initData' });

    if (route === 'me' || route === 'app') {
      const { u } = await ensureUser(auth.user, auth.start);
      const a = { ok: true, id: u.id, bot: await botUsername(), ...access(u, Date.now(), await isAdmin(u.id)) };
      if (route === 'me') return json(res, 200, a);
      await pipeline(seenCmds(u.id));
      if (a.active) return json(res, 200, { acc: a, code: getAppCode() });
      const p = await getJ('p:' + u.id);                 // доступа нет: кода не будет, только данные для экрана оплаты
      return json(res, 200, { acc: a, stats: p && p.stats ? STAT.map(([k]) => p.stats[k] || 0) : null });
    }
    if (route === 'admin') {
      if (!(await isAdmin(auth.user.id))) return json(res, 403, { error: 'forbidden' });
      return json(res, 200, await adminData());
    }
    if (route === 'sync') {
      if (!body.snap || JSON.stringify(body.snap).length > 12000) return json(res, 400, { error: 'bad snap' });
      const su = (await ensureUser(auth.user, auth.start)).u;
      if (!access(su, Date.now(), await isAdmin(su.id)).active) return json(res, 402, { error: 'no access' });
      await setJ('p:' + auth.user.id, cleanSnap(body.snap));
      return json(res, 200, { ok: true });
    }
    if (route === 'invoice') return json(res, 200, { ok: true, link: await invoiceLink(auth.user.id) });
    return json(res, 404, { error: 'not found' });
  } catch (e) {
    console.error(route, e);
    return json(res, 500, { error: 'server error' });
  }
};
module.exports._test = { checkInit, plan, localNow, cleanSnap, access, adminData, WH_SECRET };
