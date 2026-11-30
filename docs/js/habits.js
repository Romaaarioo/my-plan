// ============================================================
//  Привычки: трекер, стрики, heatmap
// ============================================================
'use strict';

const Habits = (() => {

  // ---------- расчёты ----------
  function isScheduled(habit, ymd) {
    const s = habit.schedule || { type: 'daily' };
    if (s.type === 'daily') return true;
    if (s.type === 'weekdays') {
      const days = s.days && s.days.length ? s.days : [1,2,3,4,5];
      return days.includes(U.isoDow(ymd));
    }
    return true; // times — считается каждый день, но норма другая
  }

  function timesPerWeek(habit) {
    return (habit.schedule && habit.schedule.type === 'times') ? (habit.schedule.timesPerWeek || 3) : null;
  }

  function isDone(habit, ymd) {
    const target = habit.targetPerDay || 1;
    return (habit.history[ymd] || 0) >= target;
  }

  function currentStreak(habit) {
    let streak = 0;
    let d = U.today();
    // сегодня ещё можно успеть: если сегодня не выполнено — начинаем со вчера
    if (isScheduled(habit, d) && !isDone(habit, d)) d = U.addDays(d, -1);
    for (let i = 0; i < 365; i++) {
      if (isScheduled(habit, d)) {
        if (isDone(habit, d)) streak++;
        else if (d !== U.today()) break;
      }
      d = U.addDays(d, -1);
    }
    return streak;
  }

  function bestStreak(habit) {
    let best = 0, cur = 0;
    let d = U.addDays(U.today(), -365);
    while (d < U.today()) {
      if (isScheduled(habit, d)) {
        if (isDone(habit, d)) { cur++; best = Math.max(best, cur); }
        else cur = 0;
      }
      d = U.addDays(d, 1);
    }
    return best;
  }

  function completionRate(habit, days) {
    let scheduled = 0, done = 0;
    let d = U.today();
    for (let i = 0; i < days; i++) {
      if (isScheduled(habit, d)) {
        scheduled++;
        if (isDone(habit, d)) done++;
      }
      d = U.addDays(d, -1);
    }
    return scheduled ? done / scheduled : 0;
  }

  // ---------- рендер ----------
  function render(el) {
    const habits = Store.data.habits.filter(h => !h.archived && !h.deleted);
    const today = U.today();

    let html = '<div class="habits-nav">' +
      '<div class="muted">Отмечай выполнение каждый день — маленькие шаги дают большие результаты</div>' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-primary btn-sm" id="h-add">＋ Новая привычка</button>' +
      '</div>';

    // сводка
    const doneToday = habits.filter(h => isDone(h, today)).length;
    const best = habits.length ? Math.max(...habits.map(currentStreak)) : 0;
    html += '<div class="habit-stats-row">' +
      '<div class="stat-card"><div class="stat-num">' + doneToday + '/' + habits.length + '</div><div class="stat-label">сегодня</div></div>' +
      '<div class="stat-card"><div class="stat-num">🔥 ' + best + '</div><div class="stat-label">лучший стрик</div></div>' +
      '</div>';

    if (!habits.length) {
      html += emptyHabit();
    } else {
      html += '<div id="habit-list">';
      habits.forEach(h => {
        html += habitCard(h, today);
      });
      html += '</div>';
    }

    el.innerHTML = html;
    el.querySelector('#h-add').addEventListener('click', () => openModal(null));

    el.querySelectorAll('.habit-card').forEach(card => {
      const id = card.dataset.id;
      const habit = Store.habitById(id);

      card.querySelector('.habit-check').addEventListener('click', e => {
        e.stopPropagation();
        checkHabit(id, today, 1);
      });
      const inc = card.querySelector('.habit-inc');
      if (inc) inc.addEventListener('click', e => { e.stopPropagation(); checkHabit(id, today, 1); });
      const dec = card.querySelector('.habit-dec');
      if (dec) dec.addEventListener('click', e => { e.stopPropagation(); checkHabit(id, today, -1); });

      card.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        openModal(id);
      });
      card.addEventListener('contextmenu', e => {
        e.preventDefault();
        UI.contextMenu(e.clientX, e.clientY, [
          { label: 'Редактировать', icon: '✏️', onClick: () => openModal(id) },
          { label: 'В архив', icon: '📦', onClick: () => archiveHabit(id) },
          { label: 'Удалить', icon: '🗑', danger: true, onClick: () => deleteHabit(id) }
        ]);
      });
    });
  }

  function emptyHabit() {
    return '<div class="empty-state"><div class="empty-icon">🌱</div><div class="empty-title">Привычек пока нет</div>' +
      '<div class="empty-hint">Начни с одной: зарядка, чтение, вода… Регулярность важнее интенсивности.</div></div>';
  }

  function habitCard(h, today) {
    const count = h.history[today] || 0;
    const target = h.targetPerDay || 1;
    const done = count >= target;
    const streak = currentStreak(h);
    const rate30 = Math.round(completionRate(h, 30) * 100);
    const tpw = timesPerWeek(h);
    const schedLabel = h.schedule.type === 'daily' ? 'каждый день'
      : h.schedule.type === 'weekdays' ? 'по: ' + ((h.schedule.days || []).map(d => U.WEEKDAYS_SHORT[d - 1]).join(', ') || '—')
      : tpw + ' ' + U.plural(tpw, 'раз', 'раза', 'раз') + ' в неделю';

    // heatmap: 15 недель × 7 дней
    let heat = '<div class="habit-heat">';
    const end = U.today();
    const weeks = 15;
    const startD = U.addDays(U.startOfWeek(end, 1), -7 * (weeks - 1));
    for (let w = 0; w < weeks; w++) {
      heat += '<div class="heat-col">';
      for (let dd = 0; dd < 7; dd++) {
        const day = U.addDays(startD, w * 7 + dd);
        const c = h.history[day] || 0;
        const lvl = c >= target ? 3 : c > 0 ? 1 : 0;
        const future = U.diffDays(day, end) > 0;
        const scheduled = isScheduled(h, day);
        heat += '<div class="heat-cell lvl-' + (future ? 'f' : lvl) + (scheduled ? '' : ' off') + '" title="' + day + ': ' + c + '"></div>';
      }
      heat += '</div>';
    }
    heat += '</div>';

    let counters = '';
    if (target > 1) {
      counters = '<div class="habit-counter">' +
        '<button class="icon-btn habit-dec">−</button>' +
        '<span class="habit-count">' + count + '/' + target + '</span>' +
        '<button class="icon-btn habit-inc">＋</button>' +
        '</div>';
    }

    return '<div class="habit-card" data-id="' + h.id + '" style="--h-c:' + h.color + '">' +
      '<div class="habit-left">' +
      '<button class="habit-check' + (done ? ' done' : '') + '" style="--h-c:' + h.color + '" title="Отметить">' +
      (done ? '✓' : (target > 1 ? count : '')) +
      '</button>' +
      '<div class="habit-info">' +
      '<div class="habit-name">' + h.emoji + ' ' + U.escapeHtml(h.name) + '</div>' +
      '<div class="habit-meta muted">' + U.escapeHtml(schedLabel) + ' · успешность 30д: ' + rate30 + '%</div>' +
      '</div>' +
      counters +
      '</div>' +
      heat +
      '<div class="habit-right">' +
      '<div class="habit-streak">🔥 ' + streak + '</div>' +
      '<div class="muted habit-streak-label">стрик</div>' +
      '</div>' +
      '</div>';
  }

  // ---------- действия ----------
  function checkHabit(id, day, delta) {
    const h = Store.habitById(id);
    if (!h) return;
    Store.snapshot('привычка');
    const target = h.targetPerDay || 1;
    const cur = h.history[day] || 0;
    let next = cur + delta;
    if (next < 0) next = 0;
    if (next > target) next = target;
    if (next === cur) return;
    h.history[day] = next;
    h.updatedAt = new Date().toISOString();
    if (next >= target && delta > 0) {
      Store.logActivity('habit', id);
      const streak = currentStreak(h);
      UI.beep(880, 0.12);
      if (streak > 0 && streak % 7 === 0) {
        UI.confetti();
        UI.toast('🔥 ' + streak + ' дней подряд! Так держать!');
      } else UI.toast('Отмечено ✓');
    }
    Store.save();
    App.refreshSoft();
  }

  function archiveHabit(id) {
    const h = Store.habitById(id);
    if (!h) return;
    Store.snapshot('архив привычки');
    h.archived = true;
    h.updatedAt = new Date().toISOString();
    Store.save();
    App.refreshSoft();
  }

  function deleteHabit(id) {
    const h = Store.habitById(id);
    if (!h) return;
    Store.snapshot('удаление привычки');
    h.deleted = true;
    h.deletedAt = new Date().toISOString();
    h.updatedAt = h.deletedAt;
    Store.save();
    UI.undoToast('Привычка удалена', () => { Store.undo(); App.refreshSoft(); });
    App.refreshSoft();
  }

  // ---------- модалка ----------
  function openModal(habitId) {
    const isNew = !habitId;
    const habit = isNew ? {
      id: U.id(), name: '', emoji: '🌱', color: PALETTE[(Store.data.habits.length + 3) % PALETTE.length],
      schedule: { type: 'daily' }, targetPerDay: 1, history: {}, archived: false,
      createdAt: new Date().toISOString(), order: Store.data.habits.length * 10
    } : JSON.parse(JSON.stringify(Store.habitById(habitId)));
    if (!habit) return;

    const wrap = document.createElement('div');
    wrap.innerHTML =
      '<div class="habit-form">' +
      '<input class="input" id="hf-name" type="text" placeholder="Название — «Зарядка», «Читать 20 минут»…" value="' + U.escapeHtml(habit.name) + '" />' +
      '<div class="pf-row"><div class="pf-label muted">Иконка</div><div id="hf-emoji"></div></div>' +
      '<div class="pf-row"><div class="pf-label muted">Цвет</div><div id="hf-color"></div></div>' +
      '<div class="tf-row"><label class="tf-label">Расписание</label>' +
      '<select class="input" id="hf-sched-type">' +
      '<option value="daily"' + (habit.schedule.type === 'daily' ? ' selected' : '') + '>Каждый день</option>' +
      '<option value="weekdays"' + (habit.schedule.type === 'weekdays' ? ' selected' : '') + '>Выбранные дни недели</option>' +
      '<option value="times"' + (habit.schedule.type === 'times' ? ' selected' : '') + '>N раз в неделю</option>' +
      '</select>' +
      '<div class="repeat-weekdays" id="hf-days">' +
      U.WEEKDAYS_SHORT.map((w, i) => '<button class="wd-btn' + ((habit.schedule.days || []).includes(i + 1) ? ' active' : '') + '" data-d="' + (i + 1) + '">' + w + '</button>').join('') +
      '</div>' +
      '<div id="hf-times-wrap" style="display:none; margin-top:8px"><input class="input" id="hf-times" type="number" min="1" max="7" value="' + (habit.schedule.timesPerWeek || 3) + '"></div>' +
      '</div>' +
      '<div class="tf-row"><label class="tf-label">Норма в день</label>' +
      '<div class="tf-due-wrap"><input class="input" id="hf-target" type="number" min="1" value="' + (habit.targetPerDay || 1) + '"><span class="muted" style="align-self:center">раз (например, 8 стаканов воды)</span></div>' +
      '</div>' +
      '</div>';

    let emoji = habit.emoji, color = habit.color;
    wrap.querySelector('#hf-emoji').appendChild(UI.emojiPicker(emoji, em => { emoji = em; }));
    wrap.querySelector('#hf-color').appendChild(UI.colorPicker(color, c => { color = c; }));

    const typeSel = wrap.querySelector('#hf-sched-type');
    function refreshSched() {
      wrap.querySelector('#hf-days').style.display = typeSel.value === 'weekdays' ? 'flex' : 'none';
      wrap.querySelector('#hf-times-wrap').style.display = typeSel.value === 'times' ? 'block' : 'none';
    }
    typeSel.addEventListener('change', refreshSched);
    refreshSched();
    wrap.querySelector('#hf-days').addEventListener('click', e => {
      const b = e.target.closest('.wd-btn');
      if (b) b.classList.toggle('active');
    });

    UI.modal({
      title: isNew ? 'Новая привычка' : 'Редактировать привычку',
      body: wrap,
      actions: [
        ...(isNew ? [] : [{ label: '🗑 Удалить', cls: 'btn-danger', onClick: (close) => { close(); deleteHabit(habit.id); } }]),
        { label: 'Отмена', cls: 'btn-ghost' },
        {
          label: isNew ? 'Создать' : 'Сохранить', cls: 'btn-primary', primary: true,
          onClick: (close) => {
            const name = wrap.querySelector('#hf-name').value.trim();
            if (!name) { UI.toast('Введите название', { type: 'warn' }); return; }
            Store.snapshot('сохранение привычки');
            habit.name = name;
            habit.emoji = emoji;
            habit.color = color;
            const t = typeSel.value;
            if (t === 'daily') habit.schedule = { type: 'daily' };
            else if (t === 'weekdays') {
              const days = [...wrap.querySelectorAll('#hf-days .wd-btn.active')].map(b => Number(b.dataset.d));
              habit.schedule = { type: 'weekdays', days: days.length ? days : [1, 2, 3, 4, 5] };
            } else habit.schedule = { type: 'times', timesPerWeek: U.clamp(Number(wrap.querySelector('#hf-times').value) || 3, 1, 7) };
            habit.targetPerDay = Math.max(1, Number(wrap.querySelector('#hf-target').value) || 1);
            habit.updatedAt = new Date().toISOString();
            if (isNew) Store.data.habits.push(habit);
            Store.save(); close();
            UI.toast(isNew ? 'Привычка создана' : 'Сохранено');
            App.refreshSoft();
          }
        }
      ]
    });
  }

  // ---------- для дашборда ----------
  function todayList() {
    const today = U.today();
    return Store.data.habits.filter(h => !h.archived && !h.deleted && isScheduled(h, today));
  }

  return { render, todayList, isDone, isScheduled, currentStreak, checkHabit };
})();
