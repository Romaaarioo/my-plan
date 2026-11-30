// ============================================================
//  Синхронизация через GitHub Gist
//  Данные хранятся в приватном гисте, слияние построчное
//  (last-write-wins по updatedAt каждого элемента)
// ============================================================
'use strict';

const Sync = (() => {
  const API = 'https://api.github.com';
  const FILE = 'myplan-data.json';
  let status = 'idle';        // idle | syncing | ok | error
  let lastError = null;
  let syncingNow = false;
  let lastSyncTime = 0;
  let onStatusChange = null;  // callback для индикатора

  // ---------- конфиг ----------
  function cfg() {
    const s = (Store.data && Store.data.sync) || {};
    return { token: s.token || '', gistId: s.gistId || '', auto: s.auto !== false, intervalMin: s.intervalMin || 10 };
  }

  function setCfg(patch) {
    Store.data.sync = Object.assign({ token: '', gistId: '', auto: true, intervalMin: 10 }, Store.data.sync || {}, patch);
    Store.save(true);
  }

  function headers(token) {
    return {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };
  }

  function setStatus(s, err) {
    status = s;
    lastError = err || null;
    if (s === 'ok') lastSyncTime = Date.now();
    if (onStatusChange) onStatusChange(status, lastError);
  }

  // ---------- подготовка данных (без токена!) ----------
  function payloadForPush() {
    const copy = JSON.parse(JSON.stringify(Store.data));
    if (copy.sync) { copy.sync.token = ''; } // токен никогда не покидает устройство
    copy.meta = copy.meta || {};
    copy.meta.rev = (copy.meta.rev || 0) + 1;
    copy.meta.syncedAt = new Date().toISOString();
    return copy;
  }

  // ---------- слияние ----------
  function mergeInto(local, remote) {
    const merged = JSON.parse(JSON.stringify(local));
    if (!remote || !remote.tasks) return merged;

    const COLLECTIONS = ['tasks', 'goals', 'habits', 'projects', 'spheres'];
    for (const key of COLLECTIONS) {
      const remoteArr = remote[key] || [];
      const byId = new Map((merged[key] || []).map(x => [x.id, x]));
      for (const r of remoteArr) {
        const l = byId.get(r.id);
        if (!l) {
          merged[key].push(r);
        } else {
          const lu = l.updatedAt || l.createdAt || '';
          const ru = r.updatedAt || r.createdAt || '';
          if (ru > lu) {
            // особый случай: история привычки — мержим по дням (берём max)
            if (key === 'habits' && r.history && l.history) {
              const hist = { ...l.history };
              for (const day in r.history) {
                hist[day] = Math.max(hist[day] || 0, r.history[day] || 0);
              }
              Object.assign(l, r, { history: hist });
            } else {
              Object.assign(l, r);
            }
          } else if (key === 'habits' && l.history && r.history) {
            // даже если локальная новее — объединяем историю по max
            for (const day in r.history) {
              l.history[day] = Math.max(l.history[day] || 0, r.history[day] || 0);
            }
          }
        }
      }
    }

    // активность — объединение
    const seen = new Set((merged.activity || []).map(a => JSON.stringify(a)));
    (remote.activity || []).forEach(a => {
      const k = JSON.stringify(a);
      if (!seen.has(k)) { seen.add(k); merged.activity.push(a); }
    });

    // настройки — по ревизии
    const rsrev = (remote.settings && remote.settings.rev) || 0;
    const lsrev = (merged.settings && merged.settings.rev) || 0;
    if (rsrev > lsrev) merged.settings = Object.assign({}, merged.settings, remote.settings);
    // visions — по ревизии, спрятанной в ключе __rev
    const rv = remote.visions || {}, lv = merged.visions || {};
    if ((rv.__rev || 0) > (lv.__rev || 0)) merged.visions = rv;
    else if ((rv.__rev || 0) === (lv.__rev || 0) && rv.__rev) {
      merged.visions = Object.assign({}, lv, rv, { __rev: rv.__rev });
    }

    // sync-конфиг: gistId подтягиваем, токен и авто-настройки оставляем локальные
    if (remote.sync && remote.sync.gistId && !merged.sync) merged.sync = { gistId: remote.sync.gistId };
    if (remote.sync && remote.sync.gistId && merged.sync) merged.sync.gistId = merged.sync.gistId || remote.sync.gistId;

    return merged;
  }

  // ---------- GitHub API ----------
  // Ищем уже существующий гист «Мой План» (чтобы второе устройство подключалось к тем же данным)
  async function findExistingGist(token) {
    try {
      const res = await fetch(API + '/gists?per_page=100', { headers: headers(token) });
      if (!res.ok) return null;
      const gists = await res.json();
      const mine = gists.find(g => g.files && g.files[FILE] && !g.public);
      return mine ? mine.id : null;
    } catch (e) { return null; }
  }

  async function createGist(token, data) {
    const body = {
      description: 'MyPlan — данные приложения (не редактировать вручную)',
      public: false,
      files: { [FILE]: { content: JSON.stringify(data) } }
    };
    const res = await fetch(API + '/gists', { method: 'POST', headers: headers(token), body: JSON.stringify(body) });
    if (!res.ok) {
      const err = res.status === 401 ? 'Неверный токен' : 'Ошибка GitHub: ' + res.status;
      throw new Error(err);
    }
    const gist = await res.json();
    return gist.id;
  }

  async function fetchGist(token, gistId) {
    const res = await fetch(API + '/gists/' + gistId, { headers: headers(token) });
    if (res.status === 404) throw new Error('Гист не найден — проверьте Gist ID');
    if (res.status === 401) throw new Error('Неверный токен');
    if (!res.ok) throw new Error('Ошибка GitHub: ' + res.status);
    return res.json();
  }

  async function pushToGist(token, gistId, data) {
    const body = { files: { [FILE]: { content: JSON.stringify(data) } } };
    const res = await fetch(API + '/gists/' + gistId, { method: 'PATCH', headers: headers(token), body: JSON.stringify(body) });
    if (!res.ok) throw new Error('Ошибка сохранения: ' + res.status);
  }

  // ---------- основной цикл ----------
  async function syncNow(silent) {
    const c = cfg();
    if (syncingNow) return false;
    if (!c.token) { if (!silent) UI.toast('Сначала укажите GitHub-токен в настройках', { type: 'warn' }); return false; }
    syncingNow = true;
    setStatus('syncing');
    try {
      let remoteData = null;
      let gistId = c.gistId;

      if (gistId) {
        const gist = await fetchGist(c.token, gistId);
        const file = gist.files && gist.files[FILE];
        if (file && file.content) {
          try { remoteData = JSON.parse(file.content); } catch (e) { remoteData = null; }
        }
      } else {
        // первое подключение: ищем существующий гист «Мой План» (второе устройство),
        // если нет — создаём
        gistId = await findExistingGist(c.token);
        if (!gistId) gistId = await createGist(c.token, payloadForPush());
        setCfg({ gistId });
      }

      if (remoteData && remoteData.tasks) {
        const merged = mergeInto(Store.data, remoteData);
        // сохраняем локальный токен
        const token = cfg().token;
        if (merged.sync) merged.sync.token = token;
        Store.data = merged;
      }

      // пушим объединённые данные
      await pushToGist(c.token, gistId, payloadForPush());
      Store.data.meta = Store.data.meta || {};
      Store.data.meta.lastSync = new Date().toISOString();
      Store.save(true);
      setStatus('ok');
      if (!silent) UI.toast('☁️ Синхронизировано');
      App.rerender();
      return true;
    } catch (e) {
      setStatus('error', e.message || String(e));
      if (!silent) UI.toast('Ошибка синхронизации: ' + (e.message || e), { type: 'warn' });
      return false;
    } finally {
      syncingNow = false;
    }
  }

  // ---------- проверка токена при настройке ----------
  async function connect(token) {
    if (!token || token.length < 20) { UI.toast('Токен выглядит некорректно', { type: 'warn' }); return false; }
    syncingNow = true;
    setStatus('syncing');
    try {
      let gistId = cfg().gistId;
      if (gistId) {
        await fetchGist(token, gistId); // проверяем доступ
      } else {
        gistId = await findExistingGist(token);
        if (!gistId) gistId = await createGist(token, payloadForPush());
      }
      setCfg({ token, gistId });
      setStatus('ok');
      UI.toast('☁️ Синхронизация подключена!');
      App.rerender();
      return true;
    } catch (e) {
      setStatus('error', e.message);
      UI.toast(e.message || 'Не удалось подключиться', { type: 'warn' });
      return false;
    } finally {
      syncingNow = false;
    }
  }

  function disconnect() {
    setCfg({ token: '', gistId: '' });
    setStatus('idle');
    UI.toast('Синхронизация отключена');
    App.rerender();
  }

  function isConfigured() { return !!cfg().token; }
  function getStatus() { return { status, lastError, lastSyncTime, configured: isConfigured() }; }

  // ---------- автосинхронизация ----------
  function startAuto() {
    // после старта
    setTimeout(() => { if (cfg().token && cfg().auto) syncNow(true); }, 2500);
    setInterval(() => {
      if (cfg().token && cfg().auto) syncNow(true);
    }, 10 * 60 * 1000); // каждые 10 минут
    // при возврате в окно/приложение
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && cfg().token && cfg().auto) {
        if (Date.now() - lastSyncTime > 3 * 60 * 1000) syncNow(true);
      }
    });
  }

  return { syncNow, connect, disconnect, startAuto, getStatus, setOnStatus: fn => { onStatusChange = fn; } };
})();
