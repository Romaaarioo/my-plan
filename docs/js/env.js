// ============================================================
//  Адаптер окружения: Electron или обычный браузер
//  Загружается ПЕРВЫМ. Если window.api нет (браузер) — создаём
//  браузерные реализации: localStorage, скачивание файла,
//  <input type=file> для импорта, Notification API.
// ============================================================
'use strict';

(function () {
  if (window.api) return; // Electron — используем готовый мост

  const LS_KEY = 'myplan-data';

  function readLS() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)); }
    catch (e) { return null; }
  }

  function writeLS(data) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(data)); return { ok: true }; }
    catch (e) { console.error('localStorage save failed', e); return { ok: false, error: String(e) }; }
  }

  function downloadJson(data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'my-plan-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
    return Promise.resolve({ ok: true });
  }

  function pickJsonFile() {
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) return resolve({ ok: false, canceled: true });
        const reader = new FileReader();
        reader.onload = () => {
          try { resolve({ ok: true, data: JSON.parse(reader.result) }); }
          catch (e) { resolve({ ok: false, error: String(e) }); }
        };
        reader.onerror = () => resolve({ ok: false, error: 'read error' });
        reader.readAsText(file);
      });
      input.addEventListener('cancel', () => resolve({ ok: false, canceled: true }));
      input.click();
    });
  }

  window.api = {
    loadData: async () => readLS(),
    saveData: async (data) => writeLS(data),
    saveSync: (data) => writeLS(data),
    exportData: (data) => downloadJson(data),
    importData: () => pickJsonFile(),
    backupList: async () => [],
    backupRead: async () => ({ ok: false }),
    dataPath: async () => 'localStorage (браузер)',
    openBackupDir: async () => false,
    notify: async (title, body) => {
      try {
        if (!('Notification' in window)) return false;
        if (Notification.permission === 'granted') { new Notification(title, { body }); return true; }
        if (Notification.permission !== 'denied') {
          const p = await Notification.requestPermission();
          if (p === 'granted') { new Notification(title, { body }); return true; }
        }
        return false;
      } catch (e) { return false; }
    },
    isWeb: true
  };
})();
