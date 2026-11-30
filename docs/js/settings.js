// ============================================================
//  Настройки: внешний вид, поведение, данные, сферы
// ============================================================
'use strict';

const Settings = (() => {
  const ACCENTS = ['#0a84ff','#5e5ce6','#bf5af2','#ff6482','#ff453a','#ff9f0a','#ffd60a','#30d158','#00c7be','#64d2ff','#a1a1a6','#6e6e73'];

  function render(el) {
    const s = Store.settings;
    const syncCfg = (Store.data && Store.data.sync) || {};
    const syncGistId = syncCfg.gistId || '';
    const syncAuto = syncCfg.auto;

    el.innerHTML =
      '<div class="settings-wrap">' +

      // ---- внешний вид ----
      '<div class="card"><div class="card-title">🎨 Внешний вид</div>' +
      '<div class="set-row"><div class="set-label">Тема</div>' +
      '<div class="seg" id="set-theme">' +
      segBtn('light', '☀️ Светлая', s.theme) +
      segBtn('dark', '🌙 Тёмная', s.theme) +
      segBtn('system', '💻 Системная', s.theme) +
      '</div></div>' +
      '<div class="set-row"><div class="set-label">Акцентный цвет</div><div id="set-accent" class="color-picker"></div></div>' +
      '<div class="set-row"><div class="set-label">Как вас называть?</div><input class="input" id="set-name" style="max-width:220px" type="text" placeholder="Имя" value="' + U.escapeHtml(s.userName || '') + '"></div>' +
      '</div>' +

      // ---- поведение ----
      '<div class="card"><div class="card-title">⚙️ Поведение</div>' +
      '<div class="set-row"><div class="set-label">Начало недели</div>' +
      '<div class="seg" id="set-week">' +
      segBtn('1', 'Понедельник', String(s.weekStart)) +
      segBtn('0', 'Воскресенье', String(s.weekStart)) +
      '</div></div>' +
      '<div class="set-row"><div class="set-label">Уведомления Windows</div>' +
      '<div class="seg" id="set-notif">' + segBtn('1', 'Включены', s.notifications ? '1' : '0') + segBtn('0', 'Выключены', s.notifications ? '1' : '0') + '</div></div>' +
      '<div class="set-row"><div class="set-label">Напоминать заранее</div>' +
      '<select class="input" id="set-remind" style="max-width:160px">' +
      [0, 5, 10, 15, 30, 60].map(m => '<option value="' + m + '"' + (s.remindMinutes === m ? ' selected' : '') + '>' + (m === 0 ? 'в момент задачи' : 'за ' + m + ' ' + U.plural(m, 'минуту', 'минуты', 'минут')) + '</option>').join('') +
      '</select></div>' +
      '<div class="set-row"><div class="set-label">Звуковые сигналы</div>' +
      '<div class="seg" id="set-sound">' + segBtn('1', 'Вкл', s.sound === false ? '0' : '1') + segBtn('0', 'Выкл', s.sound === false ? '0' : '1') + '</div></div>' +
      '<div class="set-row"><div class="set-label">Конфетти при выполнении</div>' +
      '<div class="seg" id="set-confetti">' + segBtn('1', 'Вкл', s.confetti === false ? '0' : '1') + segBtn('0', 'Выкл', s.confetti === false ? '0' : '1') + '</div></div>' +
      '<div class="set-row"><div class="set-label">Цитата дня на дашборде</div>' +
      '<div class="seg" id="set-quote">' + segBtn('1', 'Показывать', s.quote === false ? '0' : '1') + segBtn('0', 'Скрыть', s.quote === false ? '0' : '1') + '</div></div>' +
      '</div>' +

      // ---- помодоро ----
      '<div class="card"><div class="card-title">⏱ Таймер фокуса (помодоро)</div>' +
      '<div class="set-row"><div class="set-label">Фокус</div><input class="input" id="set-pomo-focus" type="number" min="5" max="90" style="max-width:100px" value="' + s.pomodoroFocus + '"> <span class="muted">минут</span></div>' +
      '<div class="set-row"><div class="set-label">Перерыв</div><input class="input" id="set-pomo-break" type="number" min="1" max="30" style="max-width:100px" value="' + s.pomodoroBreak + '"> <span class="muted">минут</span></div>' +
      '</div>' +

      // ---- сферы ----
      '<div class="card"><div class="card-title">⚖️ Сферы жизни</div>' +
      '<div class="muted" style="margin-bottom:10px">Сферы используются в целях и колесе баланса. Можно переименовать, добавить и удалить.</div>' +
      '<div id="spheres-editor"></div>' +
      '<button class="btn btn-ghost btn-sm" id="sphere-add">＋ Добавить сферу</button>' +
      '</div>' +

      // ---- синхронизация ----
      '<div class="card"><div class="card-title">☁️ Синхронизация (ПК ↔ iPhone)</div>' +
      '<div class="sync-hint">Данные хранятся в приватном гисте вашего GitHub. Один и тот же токен + код гиста — на всех устройствах: ПК-приложение и веб-версия на телефоне.</div>' +
      '<ol class="sync-steps">' +
      '<li>Откройте <a href="#" id="sync-token-link">github.com → создание токена</a> (подтвердите вход)</li>' +
      '<li>В поле Note напишите «MyPlan», поставьте галочку <b>gist</b> (для веб-версии на GitHub Pages нужен ещё <b>repo</b>)</li>' +
      '<li>Нажмите «Generate token» и скопируйте токен (ghp_…)</li>' +
      '<li>Вставьте токен сюда и нажмите «Подключить»</li>' +
      '</ol>' +
      '<div class="set-row" style="border-top:none"><input class="input" id="sync-token" type="password" placeholder="GitHub-токен (ghp_…)" style="max-width:280px" autocomplete="off">' +
      '<button class="btn btn-primary btn-sm" id="sync-connect">Подключить</button></div>' +
      (syncGistId ? '<div class="sync-status-line">🔗 Gist ID: <b>' + U.escapeHtml(syncGistId) + '</b> <button class="btn btn-ghost btn-sm" id="sync-copy">Копировать</button></div>' : '') +
      '<div class="set-row"><div class="set-label">Автосинхронизация</div>' +
      '<div class="seg" id="sync-auto">' + segBtn('1', 'Вкл', syncAuto === false ? '0' : '1') + segBtn('0', 'Выкл', syncAuto === false ? '0' : '1') + '</div></div>' +
      '<div class="set-col" style="margin-top:10px">' +
      '<button class="btn btn-ghost btn-sm" id="sync-now">🔄 Синхронизировать сейчас</button>' +
      (syncGistId ? '<button class="btn btn-danger btn-sm" id="sync-off">Отключить синхронизацию</button>' : '') +
      '</div>' +
      '<div class="sync-status-line" id="sync-status-line">' + syncStatusText() + '</div>' +
      '</div>' +

      // ---- данные ----
      '<div class="card"><div class="card-title">💾 Данные</div>' +
      '<div class="set-col">' +
      '<button class="btn btn-ghost btn-sm" id="data-export">⬇️ Экспортировать в файл</button>' +
      '<button class="btn btn-ghost btn-sm" id="data-import">⬆️ Импортировать из файла</button>' +
      '<button class="btn btn-ghost btn-sm" id="backup-open">🗂 Открыть папку автобэкапов</button>' +
      '<button class="btn btn-ghost btn-sm" id="data-restore-list">🕘 Восстановить из автобэкапа</button>' +
      '<div class="danger-zone-top"></div>' +
      '<button class="btn btn-danger btn-sm" id="data-clear">💣 Удалить все данные</button>' +
      '</div></div>' +

      // ---- о приложении ----
      '<div class="card"><div class="card-title">⌨️ Горячие клавиши</div>' +
      '<div class="hotkeys">' +
      hk('N', 'новая задача') + hk('Ctrl + F', 'поиск') + hk('Ctrl + K', 'быстрый переход') +
      hk('Ctrl + Z', 'отменить последнее действие') + hk('Esc', 'закрыть окно') +
      '</div></div>' +

      '<div class="about muted">Мой План v1.0 · Данные хранятся локально на вашем ПК</div>' +
      '</div>';

    bindCommon(el);
    renderSpheresEditor(el);
  }

  function segBtn(val, label, cur) {
    return '<button class="seg-btn' + (cur === val ? ' active' : '') + '" data-v="' + val + '">' + label + '</button>';
  }

  function syncStatusText() {
    if (!Sync) return '';
    const st = Sync.getStatus();
    if (!st.configured) return '<span class="muted">Не настроена</span>';
    if (st.status === 'syncing') return '☁️ Синхронизация…';
    if (st.status === 'error') return '<span style="color:var(--danger)">⚠ ' + U.escapeHtml(st.lastError || 'Ошибка') + '</span>';
    if (st.status === 'ok') return '<span style="color:var(--ok)">● </span><span class="muted">Синхронизировано ' + (st.lastSyncTime ? U.timeAgo(new Date(st.lastSyncTime).toISOString()) : '') + '</span>';
    return '<span class="muted">Готово к синхронизации</span>';
  }

  function hk(keys, desc) {
    return '<div class="hk-row"><kbd>' + keys + '</kbd><span>' + desc + '</span></div>';
  }

  function bindCommon(el) {
    const s = Store.settings;

    el.querySelector('#set-theme').addEventListener('click', e => {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      s.theme = b.dataset.v;
      applyAndSave(el, e.currentTarget);
    });
    el.querySelector('#set-week').addEventListener('click', e => {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      s.weekStart = Number(b.dataset.v);
      applyAndSave(el, e.currentTarget);
    });
    el.querySelector('#set-notif').addEventListener('click', e => {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      s.notifications = b.dataset.v === '1';
      applyAndSave(el, e.currentTarget);
    });
    el.querySelector('#set-sound').addEventListener('click', e => {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      s.sound = b.dataset.v === '1';
      applyAndSave(el, e.currentTarget);
      UI.beep(880, 0.1);
    });
    el.querySelector('#set-confetti').addEventListener('click', e => {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      s.confetti = b.dataset.v === '1';
      applyAndSave(el, e.currentTarget);
    });
    el.querySelector('#set-quote').addEventListener('click', e => {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      s.quote = b.dataset.v === '1';
      applyAndSave(el, e.currentTarget);
    });

    el.querySelector('#set-name').addEventListener('change', e => {
      s.userName = e.target.value.trim();
      Store.save(); App.refreshSoft();
    });
    el.querySelector('#set-remind').addEventListener('change', e => {
      s.remindMinutes = Number(e.target.value);
      Store.save();
    });
    el.querySelector('#set-pomo-focus').addEventListener('change', e => { s.pomodoroFocus = U.clamp(Number(e.target.value) || 25, 5, 90); Store.save(); });
    el.querySelector('#set-pomo-break').addEventListener('change', e => { s.pomodoroBreak = U.clamp(Number(e.target.value) || 5, 1, 30); Store.save(); });

    // акцент
    const accentWrap = el.querySelector('#set-accent');
    ACCENTS.forEach(c => {
      const b = document.createElement('button');
      b.className = 'color-pick' + (s.accent === c ? ' active' : '');
      b.style.background = c;
      b.addEventListener('click', () => {
        s.accent = c;
        accentWrap.querySelectorAll('.color-pick').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        App.applyAccent();
        Store.save();
      });
      accentWrap.appendChild(b);
    });

    // ---- синхронизация ----
    const tokenLink = el.querySelector('#sync-token-link');
    if (tokenLink) tokenLink.setAttribute('target', '_blank');
    el.querySelector('#sync-connect').addEventListener('click', async () => {
      const token = el.querySelector('#sync-token').value.trim();
      if (!token) { UI.toast('Вставьте токен', { type: 'warn' }); return; }
      const ok = await Sync.connect(token);
      if (ok) render(el);
    });
    const copyBtn = el.querySelector('#sync-copy');
    if (copyBtn) copyBtn.addEventListener('click', async () => {
      const gid = (Store.data.sync || {}).gistId || '';
      try { await navigator.clipboard.writeText(gid); UI.toast('Gist ID скопирован'); }
      catch (e) { UI.promptDialog('Gist ID (скопируйте вручную)', '', gid); }
    });
    el.querySelector('#sync-auto').addEventListener('click', e => {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      Store.data.sync = Object.assign({ auto: true }, Store.data.sync || {}, { auto: b.dataset.v === '1' });
      Store.save(true);
      e.currentTarget.querySelectorAll('.seg-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
    });
    el.querySelector('#sync-now').addEventListener('click', async () => {
      await Sync.syncNow(false);
      render(el);
    });
    const offBtn = el.querySelector('#sync-off');
    if (offBtn) offBtn.addEventListener('click', () => Sync.disconnect());

    // данные
    el.querySelector('#data-export').addEventListener('click', async () => {
      const res = await window.api.exportData(JSON.parse(JSON.stringify(Store.data)));
      if (res.ok) UI.toast('Экспортировано ✓');
    });
    el.querySelector('#data-import').addEventListener('click', async () => {
      const res = await window.api.importData();
      if (res.ok && res.data && res.data.tasks) {
        const ok = await UI.confirmDialog('Импортировать данные?', 'Текущие данные будут заменены данными из файла. Сейчас мы сделаем автобэкап.', 'Импортировать');
        if (ok) {
          await window.api.saveData(JSON.parse(JSON.stringify(Store.data))); // страховочный бэкап текущего
          await window.api.saveData(res.data);                                // применяем импорт
          location.reload();
        }
      }
    });
    el.querySelector('#backup-open').addEventListener('click', () => window.api.openBackupDir());
    el.querySelector('#data-restore-list').addEventListener('click', showRestoreDialog);
    el.querySelector('#data-clear').addEventListener('click', async () => {
      const ok = await UI.confirmDialog('Удалить ВСЕ данные?', 'Задачи, цели, привычки и настройки будут стёрты безвозвратно. Сначала сделайте экспорт!', 'Удалить всё');
      if (ok) {
        Store.data = Store.fresh();
        Store.save(true);
        UI.toast('Данные удалены');
        App.refreshSoft();
        App.rerender();
      }
    });
  }

  function applyAndSave(el, seg) {
    seg.querySelectorAll('.seg-btn').forEach(x => x.classList.remove('active'));
    // активный ставится при перерисовке
    Store.save(true);
    App.applyTheme();
    App.rerender();
    render(el);
  }

  function renderSpheresEditor(el) {
    const box = el.querySelector('#spheres-editor');
    function draw() {
      box.innerHTML = [...Store.data.spheres].filter(s => !s.deleted).sort((a, b) => a.order - b.order).map(s =>
        '<div class="sphere-row" data-id="' + s.id + '">' +
        '<span class="sphere-emoji">' + s.emoji + '</span>' +
        '<input class="input sr-name" type="text" value="' + U.escapeHtml(s.name) + '">' +
        '<span class="sr-color" style="background:' + s.color + '"></span>' +
        '<button class="icon-btn sr-del" title="Удалить">✕</button>' +
        '</div>').join('');

      box.querySelectorAll('.sphere-row').forEach(row => {
        const sph = Store.sphereById(row.dataset.id);
        row.querySelector('.sr-name').addEventListener('change', e => {
          sph.name = e.target.value.trim() || sph.name;
          sph.updatedAt = new Date().toISOString();
          Store.save();
        });
        row.querySelector('.sr-del').addEventListener('click', async () => {
          const cnt = Store.data.goals.filter(g => g.sphereId === sph.id && !g.deleted).length;
          const ok = await UI.confirmDialog('Удалить сферу «' + sph.name + '»?',
            cnt ? ('В этой сфере ' + cnt + ' ' + U.plural(cnt, 'цель', 'цели', 'целей') + ' — они останутся, но потеряют сферу.') : 'Сфера будет удалена.', 'Удалить');
          if (ok) {
            Store.snapshot('удаление сферы');
            Store.data.goals.forEach(g => { if (g.sphereId === sph.id) g.sphereId = null; });
            sph.deleted = true;
            sph.deletedAt = new Date().toISOString();
            sph.updatedAt = sph.deletedAt;
            Store.save();
            draw();
            App.refreshSoft();
          }
        });
        row.querySelector('.sr-color').addEventListener('click', e => {
          const rect = e.target.getBoundingClientRect();
          UI.contextMenu(rect.left, rect.bottom + 4, PALETTE.map(c => ({
            label: '', icon: '<span class="pri-dot" style="background:' + c + '"></span>', onClick: () => {
              sph.color = c; sph.updatedAt = new Date().toISOString(); Store.save(); draw(); App.refreshSoft();
            }
          })));
        });
        row.querySelector('.sphere-emoji').addEventListener('click', e => {
          const rect = e.target.getBoundingClientRect();
          UI.contextMenu(rect.left, rect.bottom + 4, EMOJI_SET.map(em => ({
            label: '', icon: em, onClick: () => { sph.emoji = em; sph.updatedAt = new Date().toISOString(); Store.save(); draw(); App.refreshSoft(); }
          })));
        });
      });
    }
    draw();

    el.querySelector('#sphere-add').addEventListener('click', () => {
      UI.promptDialog('Новая сфера жизни', 'Например: «Путешествия»').then(name => {
        if (!name) return;
        Store.snapshot('добавление сферы');
        Store.data.spheres.push({
          id: U.id(), name,
          emoji: '⭐',
          color: PALETTE[Store.data.spheres.length % PALETTE.length],
          order: Store.data.spheres.length * 10
        });
        Store.save();
        App.refreshSoft();
        render(el);
      });
    });
  }

  async function showRestoreDialog() {
    const list = await window.api.backupList();
    if (!list.length) { UI.toast('Автобэкапов пока нет — они создаются раз в день'); return; }
    UI.modal({
      title: 'Восстановление из автобэкапа',
      body: '<div class="backup-list">' + list.map(b =>
        '<div class="backup-row"><span>' + U.escapeHtml(b.name.replace('backup-', '').replace('.json', '')) + '</span>' +
        '<span class="muted">' + Math.round(b.size / 1024) + ' КБ</span>' +
        '<button class="btn btn-ghost btn-sm" data-file="' + U.escapeHtml(b.name) + '">Восстановить</button></div>').join('') + '</div>',
      actions: [{ label: 'Закрыть', cls: 'btn-ghost' }]
    }).then(() => {});
    document.querySelectorAll('.backup-row [data-file]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await UI.confirmDialog('Восстановить бэкап?', 'Текущие данные будут заменены данными из бэкапа.', 'Восстановить');
        if (!ok) return;
        const res = await window.api.backupRead(btn.dataset.file);
        if (res.ok) {
          await window.api.saveData(res.data);
          location.reload();
        } else UI.toast('Ошибка чтения бэкапа', { type: 'warn' });
      });
    });
  }

  return { render };
})();
