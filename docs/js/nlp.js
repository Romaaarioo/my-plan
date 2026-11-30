// ============================================================
//  NLP-парсер быстрого ввода задач (русский язык)
//  Примеры: «Оплатить интернет завтра в 12:00 #дом @Личное !1»
//           «Спортзал каждый пн и ср в 19:00»
//           «Сдать отчёт в пятницу»
// ============================================================
'use strict';

const NLP = (() => {
  const MONTH_WORDS = {
    'январ': 1, 'феврал': 2, 'март': 3, 'апрел': 4, 'ма': 5, 'июн': 6,
    'июл': 7, 'август': 8, 'сентябр': 9, 'октябр': 10, 'ноябр': 11, 'декабр': 12
  };
  const WEEKDAY_WORDS = {
    'понедельник': 1, 'понедельника': 1, 'пн': 1,
    'вторник': 2, 'вторника': 2, 'вт': 2,
    'среда': 3, 'среду': 3, 'среды': 3, 'ср': 3,
    'четверг': 4, 'четверга': 4, 'чт': 4,
    'пятница': 5, 'пятницу': 5, 'пятницы': 5, 'пт': 5,
    'суббота': 6, 'субботу': 6, 'субботы': 6, 'сб': 6,
    'воскресенье': 7, 'воскресенья': 7, 'вс': 7
  };

  function parse(input, todayYmd) {
    let text = ' ' + input.trim() + ' ';
    const res = { title: '', due: null, dueTime: null, priority: null, tags: [], projectName: null, repeat: null };

    // --- приоритет: !1..!4 или !! / !!! ---
    text = text.replace(/\s!([1-4])\b/g, (m, p) => { res.priority = Number(p); return ' '; });
    if (res.priority == null) {
      text = text.replace(/\s(!!!|!!)\s/g, (m, ex) => { res.priority = ex.length === 3 ? 1 : 2; return ' '; });
    }

    // --- теги #слово ---
    text = text.replace(/\s#([a-zA-Zа-яА-ЯёЁ0-9_\-]+)/g, (m, tag) => { res.tags.push(tag); return ' '; });

    // --- проект @название (одно слово) или @«Название проекта» ---
    text = text.replace(/\s@«([^»]+)»/g, (m, name) => { res.projectName = name.trim(); return ' '; });
    text = text.replace(/\s@([a-zA-Zа-яА-ЯёЁ0-9_\-]+)/g, (m, name) => { if (!res.projectName) res.projectName = name; return ' '; });

    // --- время: в 15:00 / в 15 / 15:00 ---
    text = text.replace(/\s(?:в|к)\s(\d{1,2}):(\d{2})\s/gi, (m, h, min) => {
      const hh = U.clamp(Number(h), 0, 23), mm = U.clamp(Number(min), 0, 59);
      res.dueTime = U.pad2(hh) + ':' + U.pad2(mm); return ' ';
    });
    if (!res.dueTime) {
      text = text.replace(/\s(?:в|к)\s(\d{1,2})\s/gi, (m, h) => {
        const hh = U.clamp(Number(h), 0, 23);
        if (Number(h) <= 23) { res.dueTime = U.pad2(hh) + ':00'; return ' '; }
        return m;
      });
    }
    if (!res.dueTime) {
      text = text.replace(/\s(\d{1,2}):(\d{2})\s/g, (m, h, min) => {
        const hh = Number(h), mm = Number(min);
        if (hh <= 23 && mm <= 59) { res.dueTime = U.pad2(hh) + ':' + U.pad2(mm); return ' '; }
        return m;
      });
    }

    // --- повтор: каждый день / каждую неделю / каждый месяц / каждый год ---
    text = text.replace(/\sкажд(ый|ую|ое)\s(день|неделю|месяц|год)\s/gi, (m, _, word) => {
      const w = word.toLowerCase();
      if (w === 'день') res.repeat = { type: 'daily' };
      else if (w === 'неделю') res.repeat = { type: 'weekly' };
      else if (w === 'месяц') res.repeat = { type: 'monthly' };
      else if (w === 'год') res.repeat = { type: 'yearly' };
      return ' ';
    });

    // --- «через N дн/нед» ---
    text = text.replace(/\sчерез\s(\d+|пару)\s?(дн|дня|дней|нед|недел\w+)\s/gi, (m, num, unit) => {
      const n = num === 'пару' ? 2 : Number(num);
      const days = /^нед/i.test(unit) ? n * 7 : n;
      res.due = U.addDays(todayYmd, days);
      return ' ';
    });

    // --- сегодня / завтра / послезавтра ---
    text = text.replace(/\sпослезавтра\s/gi, () => { res.due = U.addDays(todayYmd, 2); return ' '; });
    text = text.replace(/\sзавтра\s/gi, () => { res.due = U.addDays(todayYmd, 1); return ' '; });
    text = text.replace(/\sсегодня\s/gi, () => { res.due = todayYmd; return ' '; });

    // --- 12.05 или 12.05.2027 ---
    text = text.replace(/\s(\d{1,2})\.(\d{1,2})(\.(\d{2,4}))?\s/g, (m, d, mo, _y, y) => {
      const day = Number(d), month = Number(mo);
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        let year = y ? Number(y) : new Date().getFullYear();
        if (year < 100) year += 2000;
        const candidate = year + '-' + U.pad2(month) + '-' + U.pad2(day);
        if (!y) {
          // если дата уже прошла в этом году — вероятно, следующий год
          if (U.diffDays(candidate, todayYmd) < 0) {
            res.due = (year + 1) + '-' + U.pad2(month) + '-' + U.pad2(day);
          } else res.due = candidate;
        } else res.due = candidate;
        return ' ';
      }
      return m;
    });

    // --- 5 мая / мая 5 ---
    for (const stem in MONTH_WORDS) {
      const re1 = new RegExp('\\s(\\d{1,2})\\s' + stem + '[а-яё]*\\s', 'i');
      const m1 = text.match(re1);
      if (m1) {
        const day = U.clamp(Number(m1[1]), 1, 31), month = MONTH_WORDS[stem];
        let year = new Date().getFullYear();
        let candidate = year + '-' + U.pad2(month) + '-' + U.pad2(day);
        if (U.diffDays(candidate, todayYmd) < 0) candidate = (year + 1) + '-' + U.pad2(month) + '-' + U.pad2(day);
        res.due = candidate;
        text = text.replace(re1, ' ');
        break;
      }
    }

    // --- в понедельник / во вторник / пн (следующий такой день) ---
    if (!res.due) {
      for (const w in WEEKDAY_WORDS) {
        const re = new RegExp('\\s(?:в|во|по)\\s' + w + '\\s', 'i');
        const m = text.match(re);
        if (m) {
          const target = WEEKDAY_WORDS[w];
          const nowDow = U.isoDow(todayYmd);
          let delta = (target - nowDow + 7) % 7;
          if (delta === 0) delta = 7;
          res.due = U.addDays(todayYmd, delta);
          text = text.replace(re, ' ');
          break;
        }
      }
    }

    // --- чистим заголовок ---
    res.title = text.replace(/\s+/g, ' ').trim();

    // Если весь ввод — это только дата, не оставляем пустой заголовок
    if (!res.title && res.due) res.title = 'Задача';

    return res;
  }

  return { parse };
})();
