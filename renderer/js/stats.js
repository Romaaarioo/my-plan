// ============================================================
//  Статистика: продуктивность, проекты, цели
// ============================================================
'use strict';

const Stats = (() => {
  function render(el) {
    const d = Store.data;
    const today = U.today();

    // данные
    const totalCreated = d.tasks.filter(t => !t.deleted).length;
    const totalDone = d.tasks.filter(t => t.done).length;
    const doneThisWeek = d.activity.filter(a => a.t === 'task' && U.diffDays(a.d, today) >= -6 && U.diffDays(a.d, today) <= 0).length;
    const doneThisMonth = d.activity.filter(a => a.t === 'task' && a.d.slice(0, 7) === today.slice(0, 7)).length;

    // стрик задач: дней подряд с хотя бы одной выполненной задачей
    let taskStreak = 0;
    for (let i = 0; i < 365; i++) {
      const day = U.addDays(today, -i);
      const has = d.activity.some(a => a.d === day && a.t === 'task');
      if (has) taskStreak++;
      else if (i > 0) break;
    }

    // 30 дней
    const days30 = [];
    for (let i = 29; i >= 0; i--) {
      const day = U.addDays(today, -i);
      const cnt = d.activity.filter(a => a.d === day && a.t === 'task').length;
      days30.push({ label: i % 5 === 0 ? String(Number(day.slice(8, 10))) : '', value: cnt });
    }

    // 12 месяцев
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const ref = U.addMonths(today, -i);
      const key = ref.slice(0, 7);
      const cnt = d.activity.filter(a => a.d.slice(0, 7) === key && a.t === 'task').length;
      months.push({ label: U.MONTHS_RU_NOM[Number(ref.slice(5, 7)) - 1].slice(0, 3), value: cnt });
    }

    // по проектам
    const byProject = d.projects.filter(p => !p.deleted).map(p => {
      const tasks = d.tasks.filter(t => !t.deleted && t.projectId === p.id);
      const done = tasks.filter(t => t.done).length;
      return { p, total: tasks.length, done };
    }).filter(x => x.total > 0);

    // по сферам (цели)
    const sphereStats = d.spheres.filter(s => !s.deleted).map(s => {
      const goals = d.goals.filter(g => g.sphereId === s.id && !g.deleted && g.status !== 'dropped');
      const avg = goals.length ? goals.reduce((sum, g) => sum + Goals.goalProgress(g), 0) / goals.length : 0;
      return { s, count: goals.length, avg };
    });

    // привычки
    const habitRows = d.habits.filter(h => !h.archived && !h.deleted).map(h => {
      let done = 0;
      for (let i = 0; i < 30; i++) {
        const day = U.addDays(today, -i);
        const target = h.targetPerDay || 1;
        if ((h.history[day] || 0) >= target) done++;
      }
      return { h, done30: done };
    });

    const rate = totalCreated ? Math.round(totalDone / totalCreated * 100) : 0;

    let html =
      '<div class="stats-grid-cards">' +
      statCard('✅', totalDone, 'задач выполнено всего') +
      statCard('📅', doneThisWeek, U.plural(doneThisWeek, 'задача за неделю', 'задачи за неделю', 'задач за неделю')) +
      statCard('🗓', doneThisMonth, U.plural(doneThisMonth, 'задача за месяц', 'задачи за месяц', 'задач за месяц')) +
      statCard('🔥', taskStreak, U.plural(taskStreak, 'день подряд', 'дня подряд', 'дней подряд')) +
      statCard('📊', rate + '%', 'завершаемость') +
      '</div>';

    html += '<div class="dash-grid">';
    html += '<div class="card"><div class="card-title">📈 Выполнено за 30 дней</div><canvas id="st-30" class="chart"></canvas></div>';
    html += '<div class="card"><div class="card-title">🗓 По месяцам (12 мес)</div><canvas id="st-months" class="chart"></canvas></div>';

    if (byProject.length) {
      html += '<div class="card"><div class="card-title">📁 Прогресс по проектам</div>' +
        byProject.map(x => {
          const pct = Math.round(x.done / x.total * 100);
          return '<div class="proj-stat"><div class="ps-head"><span>' + x.p.emoji + ' ' + U.escapeHtml(x.p.name) + '</span><span class="muted">' + x.done + '/' + x.total + ' · ' + pct + '%</span></div>' +
            '<div class="goal-progress-bar"><div class="goal-progress-fill" style="width:' + pct + '%;background:' + x.p.color + '"></div></div></div>';
        }).join('') + '</div>';
    }

    if (sphereStats.some(x => x.count)) {
      html += '<div class="card"><div class="card-title">🎯 Прогресс по сферам</div>' +
        sphereStats.filter(x => x.count).map(x => {
          const pct = Math.round(x.avg * 100);
          return '<div class="proj-stat"><div class="ps-head"><span>' + x.s.emoji + ' ' + U.escapeHtml(x.s.name) + '</span><span class="muted">' + x.count + ' ' + U.plural(x.count, 'цель', 'цели', 'целей') + ' · ' + pct + '%</span></div>' +
            '<div class="goal-progress-bar"><div class="goal-progress-fill" style="width:' + pct + '%;background:' + x.s.color + '"></div></div></div>';
        }).join('') + '</div>';
    }

    if (habitRows.length) {
      html += '<div class="card"><div class="card-title">🌱 Привычки (30 дней)</div>' +
        habitRows.map(x => {
          const pct = Math.round(x.done30 / 30 * 100);
          return '<div class="proj-stat"><div class="ps-head"><span>' + x.h.emoji + ' ' + U.escapeHtml(x.h.name) + '</span><span class="muted">' + x.done30 + '/30 · ' + pct + '%</span></div>' +
            '<div class="goal-progress-bar"><div class="goal-progress-fill" style="width:' + pct + '%;background:' + x.h.color + '"></div></div></div>';
        }).join('') + '</div>';
    }

    html += '</div>';
    el.innerHTML = html;

    requestAnimationFrame(() => {
      UI.barChart(el.querySelector('#st-30'), days30);
      UI.barChart(el.querySelector('#st-months'), months);
    });
  }

  function statCard(icon, num, label) {
    return '<div class="stat-card"><div class="stat-num">' + icon + ' ' + num + '</div><div class="stat-label">' + U.escapeHtml(label) + '</div></div>';
  }

  return { render };
})();
