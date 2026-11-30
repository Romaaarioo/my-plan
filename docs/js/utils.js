// ============================================================
//  Утилиты: даты, форматирование, генерация id
// ============================================================
'use strict';

const U = {
  // ---------- id ----------
  id() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  },

  // ---------- даты ----------
  MONTHS_RU: ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'],
  MONTHS_RU_NOM: ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'],
  WEEKDAYS_RU: ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'],
  WEEKDAYS_SHORT: ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],

  pad2(n) { return String(n).padStart(2, '0'); },

  // Дата -> 'YYYY-MM-DD' (локальная)
  ymd(d) { return d.getFullYear() + '-' + U.pad2(d.getMonth() + 1) + '-' + U.pad2(d.getDate()); },

  today() { return U.ymd(new Date()); },

  // 'YYYY-MM-DD' -> Date (локальный полдень, чтобы не ловить DST/таймзоны)
  parse(ymdStr) {
    if (!ymdStr) return null;
    const [y, m, d] = ymdStr.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  },

  addDays(ymdStr, n) {
    const d = U.parse(ymdStr);
    d.setDate(d.getDate() + n);
    return U.ymd(d);
  },

  addMonths(ymdStr, n) {
    const d = U.parse(ymdStr);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return U.ymd(d);
  },

  addYears(ymdStr, n) { return U.addMonths(ymdStr, n * 12); },

  diffDays(a, b) { // a - b в днях
    const da = U.parse(a), db = U.parse(b);
    return Math.round((da - db) / 86400000);
  },

  // ISO-день недели (1=Пн...7=Вс) — независимость от weekStart
  isoDow(ymdStr) {
    const d = U.parse(ymdStr);
    return d.getDay() === 0 ? 7 : d.getDay();
  },

  // начало недели (1=Пн или 0=Вс)
  startOfWeek(ymdStr, weekStart) {
    const dow = U.isoDow(ymdStr); // 1..7
    const shift = weekStart === 1 ? dow - 1 : (dow === 7 ? 0 : dow);
    return U.addDays(ymdStr, -shift);
  },

  // Человеческая дата: «сегодня», «завтра», «12 мая», «12 мая 2027»
  humanDate(ymdStr) {
    if (!ymdStr) return '';
    const diff = U.diffDays(ymdStr, U.today());
    if (diff === 0) return 'сегодня';
    if (diff === 1) return 'завтра';
    if (diff === 2) return 'послезавтра';
    if (diff === -1) return 'вчера';
    const d = U.parse(ymdStr);
    const base = d.getDate() + ' ' + U.MONTHS_RU[d.getMonth()];
    if (d.getFullYear() !== new Date().getFullYear()) return base + ' ' + d.getFullYear();
    return base;
  },

  // «Сегодня, 12 мая» для заголовков
  fullDate(ymdStr) {
    const d = U.parse(ymdStr);
    return d.getDate() + ' ' + U.MONTHS_RU[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
  },

  weekdayShort(ymdStr) { return U.WEEKDAYS_SHORT[U.isoDow(ymdStr) - 1]; },
  weekdayFull(ymdStr) { return U.WEEKDAYS_RU[U.isoDow(ymdStr) - 1]; },

  // «до дедлайна: 5 дней»
  daysLeft(ymdStr) {
    if (!ymdStr) return null;
    const n = U.diffDays(ymdStr, U.today());
    if (n === 0) return { text: 'сегодня', cls: 'warn' };
    if (n < 0) return { text: 'просрочено на ' + Math.abs(n) + ' ' + U.plural(Math.abs(n), 'день','дня','дней'), cls: 'over' };
    if (n <= 7) return { text: 'через ' + n + ' ' + U.plural(n, 'день','дня','дней'), cls: 'soon' };
    return { text: 'через ' + n + ' ' + U.plural(n, 'день','дня','дней'), cls: '' };
  },

  // ---------- строки / числа ----------
  plural(n, one, few, many) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  },

  escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  clamp(v, min, max) { return Math.max(min, Math.min(max, v)); },

  debounce(fn, ms) {
    let t = null;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  },

  timeAgo(iso) {
    if (!iso) return '';
    const diff = Date.now() - new Date(iso).getTime();
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'только что';
    if (min < 60) return min + ' ' + U.plural(min, 'минуту', 'минуты', 'минут') + ' назад';
    const h = Math.floor(min / 60);
    if (h < 24) return h + ' ' + U.plural(h, 'час', 'часа', 'часов') + ' назад';
    const d = Math.floor(h / 24);
    if (d < 30) return d + ' ' + U.plural(d, 'день', 'дня', 'дней') + ' назад';
    return new Date(iso).toLocaleDateString('ru-RU');
  },

  // ---------- повторяющиеся задачи ----------
  nextDue(task, fromYmd) {
    const r = task.repeat;
    if (!r || r.type === 'none') return null;
    const base = fromYmd || task.due || U.today();
    switch (r.type) {
      case 'daily': return U.addDays(base, 1);
      case 'weekly': return U.addDays(base, 7);
      case 'monthly': return U.addMonths(base, 1);
      case 'yearly': return U.addYears(base, 1);
      case 'weekdays': {
        // ближайшая следующая дата из списка дней (1=Пн..7=Вс)
        const days = (r.days && r.days.length) ? r.days : [1,2,3,4,5];
        for (let i = 1; i <= 14; i++) {
          const nd = U.addDays(base, i);
          if (days.includes(U.isoDow(nd))) return nd;
        }
        return U.addDays(base, 7);
      }
      case 'interval': {
        const n = Math.max(1, r.interval || 1);
        return U.addDays(base, n);
      }
      default: return null;
    }
  },

  repeatLabel(r) {
    if (!r || r.type === 'none') return '';
    switch (r.type) {
      case 'daily': return 'ежедневно';
      case 'weekly': return 'еженедельно';
      case 'monthly': return 'ежемесячно';
      case 'yearly': return 'ежегодно';
      case 'weekdays': {
        const days = r.days && r.days.length ? r.days : [1,2,3,4,5];
        if (days.length === 7) return 'каждый день';
        if (days.length === 5 && [1,2,3,4,5].every(d => days.includes(d))) return 'по будням';
        if (days.length === 2 && [6,7].every(d => days.includes(d))) return 'по выходным';
        return 'по: ' + days.map(d => U.WEEKDAYS_SHORT[d - 1]).join(', ');
      }
      case 'interval': return 'каждые ' + (r.interval || 1) + ' ' + U.plural(r.interval || 1, 'день', 'дня', 'дней');
      default: return '';
    }
  },

  // ---------- кольца прогресса (SVG) ----------
  ring(pct, size, stroke, cls) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const off = c * (1 - U.clamp(pct, 0, 1));
    return '<svg class="ring ' + (cls || '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
      '<circle class="ring-bg" cx="' + size/2 + '" cy="' + size/2 + '" r="' + r + '" stroke-width="' + stroke + '" fill="none"/>' +
      '<circle class="ring-fg" cx="' + size/2 + '" cy="' + size/2 + '" r="' + r + '" stroke-width="' + stroke + '" fill="none" ' +
      'stroke-dasharray="' + c + '" stroke-dashoffset="' + off + '" stroke-linecap="round" transform="rotate(-90 ' + size/2 + ' ' + size/2 + ')"/>' +
      '</svg>';
  }
};

// Приоритеты
const PRIORITIES = {
  1: { name: 'Приоритет 1', short: 'P1', color: 'var(--p1)' },
  2: { name: 'Приоритет 2', short: 'P2', color: 'var(--p2)' },
  3: { name: 'Приоритет 3', short: 'P3', color: 'var(--p3)' },
  4: { name: 'Приоритет 4', short: 'P4', color: 'var(--p4)' }
};

// Палитра для проектов/сфер (Apple-системные цвета)
const PALETTE = ['#ff453a','#ff9f0a','#ffd60a','#30d158','#00c7be','#64d2ff','#0a84ff','#5e5ce6','#bf5af2','#ff6482','#a1a1a6','#6e6e73'];

// Эмодзи-палитра для сфер/привычек
const EMOJI_SET = ['💪','🏃','🧘','🥗','💧','😴','💰','📈','💼','🎓','📚','👨‍👩‍👧','❤️','🤝','🎯','🎨','🎮','✈️','🏝️','🎸','🧠','🌱','⚙️','🏠','🐶','✍️','🧹','⭐','🔥','🚀'];
