// ============================================================
//  Дашборд: обзор дня, фокус, привычки, цитата, колесо баланса
// ============================================================
'use strict';

const Dashboard = (() => {

  const QUOTES = [
    { t: 'Дисциплина — это выбор между тем, чего ты хочешь сейчас, и тем, чего хочешь больше всего.', a: 'Огастас Фукуя' },
    { t: 'Лучшее время посадить дерево было 20 лет назад. Второе лучшее время — сегодня.', a: 'Китайская пословица' },
    { t: 'Мы — то, что мы делаем постоянно. Совершенство — не действие, а привычка.', a: 'Аристотель' },
    { t: 'Успех — это сумма небольших усилий, повторяющихся день за днём.', a: 'Роберт Кольер' },
    { t: 'Не считай дни — заставь дни считаться.', a: 'Мохаммед Али' },
    { t: 'Тот, кто хочет, ищет возможности. Тот, кто не хочет, — причины.', a: 'Сократ' },
    { t: 'Начни там, где ты сейчас. Используй то, что имеешь. Делай то, что можешь.', a: 'Артур Эш' },
    { t: 'Маленький шаг сегодня лучше большого плана на завтра.', a: 'Питер Лакк' },
    { t: 'Секрет движения вперёд — просто начать.', a: 'Марк Твен' },
    { t: 'Твоё будущее создаётся тем, что ты делаешь сегодня, а не завтра.', a: 'Роберт Кийосаки' }
  ];

  function greeting() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return 'Доброе утро';
    if (h >= 12 && h < 18) return 'Добрый день';
    if (h >= 18 && h < 23) return 'Добрый вечер';
    return 'Доброй ночи';
  }

  function quoteOfDay() {
    const seed = Number(U.today().replace(/-/g, '')) % QUOTES.length;
    return QUOTES[seed];
  }

  function render(el) {
    const d = Store.data;
    const today = U.today();
    const name = d.settings.userName ? ', ' + d.settings.userName : '';

    // задачи на сегодня
    const todayTasks = Tasks.active().filter(t => t.due === today);
    const overdue = Tasks.active().filter(t => !t.done && t.due && t.due < today);
    const doneToday = todayTasks.filter(t => t.done).length;
    const totalToday = todayTasks.length;
    const dayPct = totalToday ? doneToday / totalToday : 0;

    // привычки
    const habits = Habits.todayList();
    const habitsDone = habits.filter(h => Habits.isDone(h, today)).length;

    // цели
    const yearNow = new Date().getFullYear();
    const activeGoals = d.goals.filter(g => g.year === yearNow && g.status === 'active' && !g.deleted);
    const nearest = activeGoals
      .filter(g => g.deadline)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))[0];

    // активность за 7 дней
    const weekData = [];
    for (let i = 6; i >= 0; i--) {
      const day = U.addDays(today, -i);
      const cnt = d.activity.filter(a => a.d === day && a.t === 'task').length;
      weekData.push({ label: U.weekdayShort(day), value: cnt });
    }

    // сферы для радара
    const radar = d.spheres.filter(s => !s.deleted).map(s => {
      const goals = d.goals.filter(g => g.sphereId === s.id && !g.deleted && g.status !== 'dropped' && g.year >= yearNow);
      const v = goals.length ? goals.reduce((sum, g) => sum + Goals.goalProgress(g), 0) / goals.length : 0;
      return { label: s.name.replace(' и ', ' / '), value: v };
    }).filter(v => v.value > 0);

    const q = quoteOfDay();

    let html =
      '<div class="dash-greeting">' +
      '<div><div class="dash-hello">' + greeting() + name + '!</div>' +
      '<div class="muted">' + U.weekdayFull(today) + ', ' + U.fullDate(today) + '</div></div>' +
      '<div class="dash-ring">' + U.ring(dayPct, 64, 6) +
      '<div class="dash-ring-label">' + doneToday + '/' + totalToday + '</div></div>' +
      '</div>';

    // быстрые цифры
    html += '<div class="dash-quick">' +
      quickStat('📌', overdue.length, U.plural(overdue.length, 'просроченная задача', 'просроченные задачи', 'просроченных задач'), overdue.length ? 'over' : '') +
      quickStat('🔥', HabitsTodayStreak(), 'дней стрик привычек', '') +
      quickStat('🎯', activeGoals.length, U.plural(activeGoals.length, 'активная цель', 'активные цели', 'активных целей'), '') +
      '</div>';

    html += '<div class="dash-grid">';

    // Фокус дня
    html += '<div class="card dash-focus"><div class="card-title">📌 Фокус на сегодня</div>';
    const focus = todayTasks.filter(t => !t.done).sort((a, b) => (a.priority || 4) - (b.priority || 4)).slice(0, 3);
    if (overdue.length) {
      html += '<div class="dash-overdue-hint">⚠️ Есть просроченные — <a class="link" id="go-overdue">посмотреть</a></div>';
    }
    if (focus.length) html += '<div class="task-list">' + focus.map(t => Tasks.taskRow(t)).join('') + '</div>';
    else if (totalToday && doneToday === totalToday) html += '<div class="empty-state small">🎉 Все задачи на сегодня выполнены!</div>';
    else html += '<div class="empty-state small">Нет задач на сегодня.<br><button class="btn btn-primary btn-sm" id="dash-add" style="margin-top:8px">＋ Добавить</button></div>';
    html += '</div>';

    // Привычки
    html += '<div class="card dash-habits"><div class="card-title">🌱 Привычки сегодня</div>';
    if (habits.length) {
      html += habits.map(h => {
        const done = Habits.isDone(h, today);
        return '<button class="habit-quick' + (done ? ' done' : '') + '" data-habit="' + h.id + '" style="--h-c:' + h.color + '">' +
          '<span class="hq-check">' + (done ? '✓' : '') + '</span>' +
          '<span class="hq-name">' + h.emoji + ' ' + U.escapeHtml(h.name) + '</span>' +
          '<span class="hq-streak">🔥 ' + Habits.currentStreak(h) + '</span></button>';
      }).join('');
      html += '<div class="muted" style="margin-top:8px">' + habitsDone + ' из ' + habits.length + ' отмечено</div>';
    } else html += '<div class="empty-state small">Привычек пока нет.<br><button class="btn btn-ghost btn-sm" id="dash-go-habits" style="margin-top:8px">Создать первую</button></div>';
    html += '</div>';

    // Неделя
    html += '<div class="card"><div class="card-title">📈 Активность за 7 дней</div><canvas id="dash-week-chart" class="chart"></canvas></div>';

    // Баланс жизни
    html += '<div class="card"><div class="card-title">⚖️ Баланс жизни</div><canvas id="dash-radar" class="chart chart-sq"></canvas>' +
      (radar.length ? '' : '<div class="muted" style="text-align:center">Создай цели по сферам — увидишь баланс жизни здесь</div>') + '</div>';

    // Цитата
    html += '<div class="card card-quote"><div class="quote-text">«' + (d.settings.quote === false ? '' : U.escapeHtml(q.t)) + '»</div>' +
      '<div class="quote-author muted">— ' + U.escapeHtml(q.a) + '</div></div>';

    // Дедлайн целей
    html += '<div class="card"><div class="card-title">🎯 Цели рядом</div>';
    if (nearest) {
      const dl = U.daysLeft(nearest.deadline);
      html += '<div class="nearest-goal">' +
        '<div class="nearest-title">' + U.escapeHtml(nearest.title) + '</div>' +
        '<div class="goal-progress"><div class="goal-progress-bar"><div class="goal-progress-fill" style="width:' + Math.round(Goals.goalProgress(nearest) * 100) + '%"></div></div></div>' +
        '<div class="muted">' + U.escapeHtml(dl.text) + ' · ' + Math.round(Goals.goalProgress(nearest) * 100) + '%</div></div>';
    } else html += '<div class="empty-state small">Нет целей с дедлайнами</div>';
    html += '<button class="btn btn-ghost btn-sm" id="dash-go-goals" style="margin-top:10px">Все цели →</button></div>';

    html += '</div>';

    el.innerHTML = html;

    // ---------- события ----------
    el.querySelectorAll('.habit-quick').forEach(b => b.addEventListener('click', () => Habits.checkHabit(b.dataset.habit, today, 1)));
    const goOverdue = el.querySelector('#go-overdue');
    if (goOverdue) goOverdue.addEventListener('click', () => App.go('week'));
    const dashAdd = el.querySelector('#dash-add');
    if (dashAdd) dashAdd.addEventListener('click', () => Tasks.openModal(null, { due: today }));
    const goHabits = el.querySelector('#dash-go-habits');
    if (goHabits) goHabits.addEventListener('click', () => App.go('habits'));
    const goGoals = el.querySelector('#dash-go-goals');
    if (goGoals) goGoals.addEventListener('click', () => App.go('goals'));
    const focusList = el.querySelector('.dash-focus .task-list');
    if (focusList) Tasks.bindList(focusList);

    // графики
    requestAnimationFrame(() => {
      const wc = el.querySelector('#dash-week-chart');
      if (wc) UI.barChart(wc, weekData);
      const rc = el.querySelector('#dash-radar');
      if (rc && radar.length) UI.radarChart(rc, radar);
    });
  }

  function quickStat(icon, num, label, cls) {
    return '<div class="stat-card ' + cls + '"><div class="stat-num">' + icon + ' ' + num + '</div><div class="stat-label">' + U.escapeHtml(label) + '</div></div>';
  }

  function HabitsTodayStreak() {
    // общий стрик: дней подряд, когда выполнена хотя бы одна привычка
    let streak = 0;
    let d = U.today();
    for (let i = 0; i < 365; i++) {
      const has = Store.data.activity.some(a => a.d === d && a.t === 'habit');
      if (has) streak++;
      else if (i > 0) break;
      d = U.addDays(d, -1);
    }
    return streak;
  }

  return { render };
})();
