// ============================================================
//  Цели: годы, сферы жизни, прогресс, контрольные точки
// ============================================================
'use strict';

const Goals = (() => {
  let currentYear = new Date().getFullYear();

  // ---------- вычисление прогресса цели ----------
  function goalProgress(goal) {
    if (goal.status === 'done') return 1;
    switch (goal.progressType) {
      case 'milestones': {
        if (!goal.milestones || !goal.milestones.length) return goal.current || 0;
        return goal.milestones.filter(m => m.done).length / goal.milestones.length;
      }
      case 'tasks': {
        const linked = (goal.taskIds || []).map(id => Store.taskById(id)).filter(Boolean);
        if (!linked.length) return 0;
        return linked.filter(t => t.done).length / linked.length;
      }
      case 'number': {
        const target = goal.target || 1;
        return U.clamp((goal.current || 0) / target, 0, 1);
      }
      default: return U.clamp(goal.current || 0, 0, 1); // percent
    }
  }

  function progressLabel(goal) {
    switch (goal.progressType) {
      case 'milestones': {
        const done = (goal.milestones || []).filter(m => m.done).length;
        const total = (goal.milestones || []).length;
        return total ? done + '/' + total + ' этапов' : 'нет этапов';
      }
      case 'tasks': {
        const linked = (goal.taskIds || []).map(id => Store.taskById(id)).filter(Boolean);
        return linked.filter(t => t.done).length + '/' + linked.length + ' задач';
      }
      case 'number': return (goal.current || 0) + ' / ' + (goal.target || 0) + (goal.unit ? ' ' + goal.unit : '');
      default: return Math.round((goal.current || 0) * 100) + '%';
    }
  }

  // ---------- рендер ----------
  function render(el, year) {
    if (year) currentYear = Number(year);
    const d = Store.data;
    const yearGoals = d.goals.filter(g => g.year === currentYear && !g.deleted);
    const vision = d.visions[currentYear] || '';

    let html = '<div class="goals-nav">' +
      '<button class="btn btn-ghost btn-sm" id="g-prev">←</button>' +
      '<div class="goals-year">' + currentYear + '</div>' +
      '<button class="btn btn-ghost btn-sm" id="g-next">→</button>' +
      '<span class="muted goals-nav-hint">целей: ' + yearGoals.filter(g => g.status === 'active').length + '</span>' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-ghost btn-sm" id="g-vision-toggle">🌟 Видение года</button>' +
      '<button class="btn btn-primary btn-sm" id="g-add">＋ Новая цель</button>' +
      '</div>';

    // Видение года
    html += '<div class="vision-card' + (vision ? ' has-text' : '') + '" id="vision-card">' +
      '<div class="vision-preview">' + (vision ? U.escapeHtml(vision.length > 180 ? vision.slice(0, 180) + '…' : vision) : '<span class="muted">Опиши, каким должен стать твой ' + currentYear + ' год. Чего ты хочешь достичь? Каким человеком стать?</span>') + '</div>' +
      '</div>';

    // Группировка по сферам
    const spheres = [...d.spheres].filter(s => !s.deleted).sort((a, b) => a.order - b.order);
    const used = new Set();

    spheres.forEach(sph => {
      const goals = yearGoals.filter(g => g.sphereId === sph.id);
      used.add(sph.id);
      const avg = goals.length ? goals.reduce((s, g) => s + goalProgress(g), 0) / goals.length : 0;
      html += '<div class="sphere-block">' +
        '<div class="sphere-header">' +
        '<div class="sphere-icon" style="background:' + sph.color + '18;color:' + sph.color + '">' + sph.emoji + '</div>' +
        '<div class="sphere-name">' + U.escapeHtml(sph.name) + '</div>' +
        (goals.length ? '<div class="sphere-avg">' + U.ring(avg, 30, 3) + '</div>' : '') +
        '<div class="spacer"></div>' +
        '<button class="icon-btn sphere-add" data-sphere="' + sph.id + '" title="Цель в этой сфере">＋</button>' +
        '</div>';

      if (!goals.length) {
        html += '<div class="sphere-empty muted">Пока нет целей в этой сфере</div>';
      } else {
        html += '<div class="goals-grid">' + goals.map(goalCard).join('') + '</div>';
      }
      html += '</div>';
    });

    // цели без сферы
    const orphan = yearGoals.filter(g => !g.sphereId || !d.spheres.some(s => s.id === g.sphereId));
    if (orphan.length) {
      html += '<div class="sphere-block"><div class="sphere-header"><div class="sphere-icon">❓</div><div class="sphere-name">Без сферы</div></div>' +
        '<div class="goals-grid">' + orphan.map(goalCard).join('') + '</div></div>';
    }

    if (!yearGoals.length) {
      html += '<div class="empty-state"><div class="empty-icon">🎯</div><div class="empty-title">Целей на ' + currentYear + ' год пока нет</div>' +
        '<div class="empty-hint">Определи, чего хочешь достичь в каждой сфере жизни. Начни с 3–5 главных целей.</div></div>';
    }

    el.innerHTML = html;

    // ---------- события ----------
    el.querySelector('#g-prev').addEventListener('click', () => { currentYear--; App.rerender(); });
    el.querySelector('#g-next').addEventListener('click', () => { currentYear++; App.rerender(); });
    el.querySelector('#g-add').addEventListener('click', () => openModal(null, { year: currentYear }));
    el.querySelectorAll('.sphere-add').forEach(b => b.addEventListener('click', () => openModal(null, { year: currentYear, sphereId: b.dataset.sphere })));

    const visionCard = el.querySelector('#vision-card');
    visionCard.addEventListener('click', () => {
      UI.promptDialog('Видение ' + currentYear + ' года', 'Мой ' + currentYear + ' год — это…', d.visions[currentYear] || '').then(v => {
        if (v === null) return;
        Store.snapshot('видение года');
        d.visions[currentYear] = v;
        Store.save();
        App.rerender();
      });
    });

    el.querySelectorAll('.goal-card').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('.goal-check-btn')) return;
        openModal(card.dataset.id);
      });
      const checkBtn = card.querySelector('.goal-check-btn');
      if (checkBtn) checkBtn.addEventListener('click', e => {
        e.stopPropagation();
        completeGoal(card.dataset.id);
      });
      card.addEventListener('contextmenu', e => {
        e.preventDefault();
        UI.contextMenu(e.clientX, e.clientY, [
          { label: 'Редактировать', icon: '✏️', onClick: () => openModal(card.dataset.id) },
          { label: 'Выполнена 🎉', icon: '🏆', onClick: () => completeGoal(card.dataset.id) },
          'sep',
          { label: 'В архив (пауза)', icon: '⏸', onClick: () => setGoalStatus(card.dataset.id, 'paused') },
          { label: 'Отказаться', icon: '🚫', danger: true, onClick: () => setGoalStatus(card.dataset.id, 'dropped') },
          { label: 'Удалить', icon: '🗑', danger: true, onClick: () => deleteGoal(card.dataset.id) }
        ]);
      });
    });
  }

  function goalCard(goal) {
    const sph = Store.sphereById(goal.sphereId);
    const pct = goalProgress(goal);
    const dl = goal.deadline ? U.daysLeft(goal.deadline) : null;
    const statusCls = goal.status === 'done' ? ' done' : goal.status === 'paused' ? ' paused' : goal.status === 'dropped' ? ' dropped' : '';
    const statusLabel = { done: '🏆 Выполнена', paused: '⏸ Пауза', dropped: '🚫 Отказ' }[goal.status] || '';

    const msTotal = (goal.milestones || []).length;
    const msDone = (goal.milestones || []).filter(m => m.done).length;
    const linked = (goal.taskIds || []).length;

    return '<div class="goal-card' + statusCls + '" data-id="' + goal.id + '">' +
      '<div class="goal-top">' +
      '<div class="goal-title">' + U.escapeHtml(goal.title) + '</div>' +
      (goal.status === 'active' ? '<button class="icon-btn goal-check-btn" title="Отметить выполненной">✓</button>' : '') +
      '</div>' +
      (statusLabel ? '<div class="goal-status">' + statusLabel + '</div>' : '') +
      '<div class="goal-progress"><div class="goal-progress-bar"><div class="goal-progress-fill" style="width:' + Math.round(pct * 100) + '%;background:' + (sph ? sph.color : 'var(--accent)') + '"></div></div>' +
      '<div class="goal-progress-label">' + U.escapeHtml(progressLabel(goal)) + '</div></div>' +
      ((goal.milestones && msTotal) ? '<div class="goal-meta">☑ Этапы: ' + msDone + '/' + msTotal + '</div>' : '') +
      (linked ? '<div class="goal-meta">📎 Задач: ' + linked + '</div>' : '') +
      (goal.deadline ? '<div class="goal-meta ' + (dl && dl.cls === 'over' ? 'over' : '') + '">⏳ ' + (dl ? U.escapeHtml(dl.text) : '') + '</div>' : '') +
      (sph ? '<div class="goal-sphere-tag" style="color:' + sph.color + '">' + sph.emoji + ' ' + U.escapeHtml(sph.name) + '</div>' : '') +
      '</div>';
  }

  // ---------- действия ----------
  function completeGoal(id) {
    const goal = Store.goalById(id);
    if (!goal) return;
    Store.snapshot('выполнение цели');
    goal.status = goal.status === 'done' ? 'active' : 'done';
    goal.doneAt = goal.status === 'done' ? new Date().toISOString() : null;
    goal.updatedAt = new Date().toISOString();
    Store.save();
    if (goal.status === 'done') {
      UI.confetti();
      UI.beep(1040, 0.3);
      UI.toast('🏆 Цель выполнена! Отличная работа!');
    }
    App.refreshSoft();
  }

  function setGoalStatus(id, status) {
    const goal = Store.goalById(id);
    if (!goal) return;
    Store.snapshot('статус цели');
    goal.status = status;
    goal.updatedAt = new Date().toISOString();
    Store.save();
    App.refreshSoft();
  }

  function deleteGoal(id) {
    const goal = Store.goalById(id);
    if (!goal) return;
    Store.snapshot('удаление цели');
    goal.deleted = true;
    goal.deletedAt = new Date().toISOString();
    goal.updatedAt = goal.deletedAt;
    Store.save();
    UI.undoToast('Цель удалена', () => { Store.undo(); App.refreshSoft(); });
    App.refreshSoft();
  }

  // ---------- модалка цели ----------
  function openModal(goalId, defaults) {
    defaults = defaults || {};
    const isNew = !goalId;
    const goal = isNew ? {
      id: U.id(), title: '', sphereId: defaults.sphereId || (Store.data.spheres[0] && Store.data.spheres[0].id) || '',
      year: defaults.year || currentYear, description: '', deadline: null,
      progressType: 'percent', target: 10, current: 0, unit: '',
      milestones: [], taskIds: [], status: 'active',
      createdAt: new Date().toISOString(), doneAt: null
    } : JSON.parse(JSON.stringify(Store.goalById(goalId)));
    if (!goal) return;

    const wrap = document.createElement('div');
    wrap.innerHTML = goalFormHTML(goal);
    const form = wrap.firstElementChild;

    // контрольные точки
    bindMilestonesEditor(form, goal.milestones, goal);

    // привязка задач
    const taskSelect = form.querySelector('#gf-task-select');
    const taskList = form.querySelector('#gf-tasks');
    function renderLinked() {
      taskList.innerHTML = (goal.taskIds || []).map(id => {
        const t = Store.taskById(id);
        if (!t) return '';
        return '<label class="check-row"><input type="checkbox" data-task="' + id + '"' + (t.done ? ' checked' : '') + '> ' + U.escapeHtml(t.title) + (t.done ? ' ✅' : '') + '</label>';
      }).join('') || '<div class="muted">Задачи не привязаны</div>';
      taskList.querySelectorAll('input[data-task]').forEach(cb => cb.addEventListener('change', () => {
        const tid = cb.dataset.task;
        const t = Store.taskById(tid);
        if (t) t.done = cb.checked;
        Store.save();
        App.refreshSoft();
      }));
    }
    renderLinked();
    taskSelect.addEventListener('change', () => {
      const tid = taskSelect.value;
      if (tid && !goal.taskIds.includes(tid)) {
        goal.taskIds.push(tid);
        renderLinked();
        // обновить селект
        taskSelect.querySelector('option[value="' + tid + '"]').disabled = true;
        taskSelect.value = '';
      }
    });

    // тип прогресса
    const typeSel = form.querySelector('#gf-progress-type');
    function refreshProgressUI() {
      const t = typeSel.value;
      form.querySelector('#gf-number-wrap').style.display = t === 'number' ? 'flex' : 'none';
      form.querySelector('#gf-percent-wrap').style.display = t === 'percent' ? 'flex' : 'none';
    }
    typeSel.addEventListener('change', refreshProgressUI);
    refreshProgressUI();

    const actions = [
      ...(isNew ? [] : [
        { label: '🗑 Удалить', cls: 'btn-danger', onClick: (close) => { close(); deleteGoal(goal.id); } }
      ]),
      { label: 'Отмена', cls: 'btn-ghost' },
      {
        label: isNew ? 'Создать цель' : 'Сохранить', cls: 'btn-primary', primary: true,
        onClick: (close) => {
          const title = form.querySelector('#gf-title').value.trim();
          if (!title) { UI.toast('Введите название цели', { type: 'warn' }); return; }
          Store.snapshot('сохранение цели');
          goal.title = title;
          goal.sphereId = form.querySelector('#gf-sphere').value || null;
          goal.year = Number(form.querySelector('#gf-year').value);
          goal.description = form.querySelector('#gf-desc').value;
          goal.deadline = form.querySelector('#gf-deadline').value || null;
          goal.progressType = typeSel.value;
          goal.updatedAt = new Date().toISOString();
          if (goal.progressType === 'number') {
            goal.target = Number(form.querySelector('#gf-target').value) || 1;
            goal.current = Number(form.querySelector('#gf-current').value) || 0;
            goal.unit = form.querySelector('#gf-unit').value.trim();
          }
          if (goal.progressType === 'percent') {
            goal.current = Number(form.querySelector('#gf-percent').value) / 100;
          }
          if (isNew) Store.data.goals.push(goal);
          Store.save();
          close();
          UI.toast(isNew ? 'Цель создана' : 'Сохранено');
          App.refreshSoft();
        }
      }
    ];

    UI.modal({ title: isNew ? 'Новая цель' : 'Редактировать цель', body: wrap, actions, wide: true });
  }

  function goalFormHTML(goal) {
    const sphereOpts = ['<option value="">— без сферы —</option>'].concat(
      Store.data.spheres.filter(s => !s.deleted).map(s => '<option value="' + s.id + '"' + (s.id === goal.sphereId ? ' selected' : '') + '>' + s.emoji + ' ' + U.escapeHtml(s.name) + '</option>')
    ).join('');
    const years = [];
    const yNow = new Date().getFullYear();
    for (let y = yNow - 1; y <= yNow + 10; y++) years.push(y);
    const yearOpts = years.map(y => '<option value="' + y + '"' + (y === goal.year ? ' selected' : '') + '>' + y + '</option>').join('');
    const taskOpts = Store.data.tasks.filter(t => !t.deleted).map(t =>
      '<option value="' + t.id + '"' + ((goal.taskIds || []).includes(t.id) ? ' disabled' : '') + '>' + U.escapeHtml((t.done ? '✓ ' : '') + t.title) + '</option>'
    ).join('');

    return '<div class="goal-form">' +
      '<input class="input" id="gf-title" type="text" placeholder="Название цели — «Выучить английский до B2»" value="' + U.escapeHtml(goal.title) + '" />' +

      '<div class="tf-row-2">' +
      '<div><label class="tf-label">Сфера жизни</label><select class="input" id="gf-sphere">' + sphereOpts + '</select></div>' +
      '<div><label class="tf-label">Год</label><select class="input" id="gf-year">' + yearOpts + '</select></div>' +
      '</div>' +

      '<div class="tf-row"><label class="tf-label">Описание / зачем эта цель</label>' +
      '<textarea class="input" id="gf-desc" rows="2" placeholder="Почему это важно? Как поймёшь, что достиг?">' + U.escapeHtml(goal.description || '') + '</textarea></div>' +

      '<div class="tf-row-2">' +
      '<div><label class="tf-label">Дедлайн</label><input class="input" id="gf-deadline" type="date" value="' + (goal.deadline || '') + '" /></div>' +
      '<div><label class="tf-label">Способ измерения</label>' +
      '<select class="input" id="gf-progress-type">' +
      '<option value="percent"' + (goal.progressType === 'percent' ? ' selected' : '') + '>Проценты (вручную)</option>' +
      '<option value="number"' + (goal.progressType === 'number' ? ' selected' : '') + '>Числовая цель</option>' +
      '<option value="milestones"' + (goal.progressType === 'milestones' ? ' selected' : '') + '>Контрольные точки</option>' +
      '<option value="tasks"' + (goal.progressType === 'tasks' ? ' selected' : '') + '>По связанным задачам</option>' +
      '</select></div>' +
      '</div>' +

      '<div class="tf-row-2" id="gf-number-wrap" style="display:none">' +
      '<div><label class="tf-label">Цель (сколько)</label><input class="input" id="gf-target" type="number" min="1" value="' + (goal.target || 10) + '"></div>' +
      '<div><label class="tf-label">Уже есть</label><input class="input" id="gf-current" type="number" value="' + (goal.current || 0) + '"></div>' +
      '<div><label class="tf-label">Единица</label><input class="input" id="gf-unit" type="text" placeholder="кг, км, книг…" value="' + U.escapeHtml(goal.unit || '') + '"></div>' +
      '</div>' +

      '<div class="tf-row" id="gf-percent-wrap">' +
      '<label class="tf-label">Текущий прогресс: <b id="gf-percent-val">' + Math.round((goal.current || 0) * 100) + '%</b></label>' +
      '<input type="range" id="gf-percent" min="0" max="100" step="5" value="' + Math.round((goal.current || 0) * 100) + '" />' +
      '</div>' +

      '<div class="tf-row"><label class="tf-label">Контрольные точки</label>' +
      '<div id="gf-milestones"></div>' +
      '<div class="subtask-add"><input class="input" id="gf-ms-input" type="text" placeholder="Этап цели… (Enter)" /><button class="btn btn-ghost btn-sm" id="gf-ms-add">＋</button></div>' +
      '</div>' +

      '<div class="tf-row"><label class="tf-label">Связанные задачи (их выполнение двигает цель)</label>' +
      '<div id="gf-tasks" class="linked-tasks"></div>' +
      '<select class="input" id="gf-task-select"><option value="">＋ привязать задачу…</option>' + taskOpts + '</select>' +
      '</div>' +

      '</div>';
  }

  function bindMilestonesEditor(form, milestones, goal) {
    const box = form.querySelector('#gf-milestones');
    function render() {
      box.innerHTML = milestones.map((m, i) =>
        '<div class="subtask-row" data-i="' + i + '">' +
        '<input type="checkbox" class="st-check"' + (m.done ? ' checked' : '') + '>' +
        '<input class="input st-title" type="text" value="' + U.escapeHtml(m.title) + '">' +
        '<button class="st-del">✕</button></div>').join('');
      box.querySelectorAll('.subtask-row').forEach(row => {
        const i = Number(row.dataset.i);
        row.querySelector('.st-check').addEventListener('change', e => { milestones[i].done = e.target.checked; });
        row.querySelector('.st-title').addEventListener('input', e => { milestones[i].title = e.target.value; });
        row.querySelector('.st-del').addEventListener('click', () => { milestones.splice(i, 1); render(); });
      });
    }
    render();
    const input = form.querySelector('#gf-ms-input');
    function add() {
      const v = input.value.trim();
      if (!v) return;
      milestones.push({ id: U.id(), title: v, done: false });
      input.value = '';
      render();
      input.focus();
    }
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    form.querySelector('#gf-ms-add').addEventListener('click', add);

    // живой %
    const percent = form.querySelector('#gf-percent');
    if (percent) percent.addEventListener('input', () => {
      form.querySelector('#gf-percent-val').textContent = percent.value + '%';
    });
  }

  return { render, goalProgress, progressLabel, openModal, completeGoal };
})();
