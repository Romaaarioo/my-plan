// ============================================================
//  Мой План — Ту-ду + планирование жизни
//  Electron main process
// ============================================================
const { app, BrowserWindow, ipcMain, dialog, Notification, shell } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;

const DATA_FILE = () => path.join(app.getPath('userData'), 'myplan-data.json');
const BACKUP_DIR = () => path.join(app.getPath('userData'), 'backups');
const MAX_BACKUPS = 14;

// ---------- helpers ----------
function ensureDirs() {
  try { fs.mkdirSync(BACKUP_DIR(), { recursive: true }); } catch (e) {}
}

function readData() {
  const file = DATA_FILE();
  try {
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, 'utf8');
    // отрезаем BOM, если вдруг появился (ломает JSON.parse)
    const clean = raw.charCodeAt(0) === 0xFEFF ? raw.slice(1) : raw;
    try {
      return JSON.parse(clean);
    } catch (parseErr) {
      // файл повреждён — НЕ начинаем с нуля, а сохраняем повреждённый файл отдельно
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      try { fs.writeFileSync(path.join(path.dirname(file), 'myplan-data.corrupt-' + stamp + '.json'), raw); } catch (e) {}
      console.error('data file corrupted, saved aside as myplan-data.corrupt-' + stamp + '.json', parseErr);
      return null;
    }
  } catch (e) {
    console.error('readData error', e);
    return null;
  }
}

function writeData(data) {
  const file = DATA_FILE();
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, 'utf8'), 'utf8');
  fs.renameSync(tmp, file);
}

function makeAutoBackup() {
  try {
    const file = DATA_FILE();
    if (!fs.existsSync(file)) return;
    const stat = fs.statSync(file);
    const today = new Date().toISOString().slice(0, 10);
    const modifiedDay = stat.mtime.toISOString().slice(0, 10);
    if (modifiedDay === today) return; // уже есть сегодняшний бэкап-кандидат
    const name = 'backup-' + today + '.json';
    const dest = path.join(BACKUP_DIR(), name);
    if (!fs.existsSync(dest)) fs.copyFileSync(file, dest);
    // чистим старые
    const files = fs.readdirSync(BACKUP_DIR())
      .filter(f => f.startsWith('backup-') && f.endsWith('.json'))
      .sort();
    while (files.length > MAX_BACKUPS) {
      fs.unlinkSync(path.join(BACKUP_DIR(), files.shift()));
    }
  } catch (e) {
    console.error('backup error', e);
  }
}

// ---------- window ----------
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 980,
    minHeight: 620,
    show: false,
    backgroundColor: '#f6f7f9',
    title: 'Мой План',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());

  // Открываем внешние ссылки в системном браузере
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

// ---------- IPC: данные ----------
ipcMain.handle('data:load', () => {
  ensureDirs();
  makeAutoBackup();
  return readData();
});

ipcMain.handle('data:save', (e, data) => {
  try { writeData(data); return { ok: true }; }
  catch (err) { return { ok: false, error: String(err) }; }
});

ipcMain.on('data:save-sync', (e, data) => {
  try { writeData(data); e.returnValue = { ok: true }; }
  catch (err) { e.returnValue = { ok: false, error: String(err) }; }
});

ipcMain.handle('data:export', async (e, data) => {
  const win = BrowserWindow.getFocusedWindow() || mainWindow;
  const res = await dialog.showSaveDialog(win, {
    title: 'Экспорт данных',
    defaultPath: 'my-plan-backup-' + new Date().toISOString().slice(0, 10) + '.json',
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  try {
    fs.writeFileSync(res.filePath, JSON.stringify(data, null, 2), 'utf8');
    return { ok: true, path: res.filePath };
  } catch (err) { return { ok: false, error: String(err) }; }
});

ipcMain.handle('data:import', async () => {
  const win = BrowserWindow.getFocusedWindow() || mainWindow;
  const res = await dialog.showOpenDialog(win, {
    title: 'Импорт данных',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true };
  try {
    const raw = fs.readFileSync(res.filePaths[0], 'utf8');
    const data = JSON.parse(raw);
    return { ok: true, data };
  } catch (err) { return { ok: false, error: String(err) }; }
});

ipcMain.handle('backup:list', () => {
  try {
    return fs.readdirSync(BACKUP_DIR())
      .filter(f => f.startsWith('backup-') && f.endsWith('.json'))
      .sort().reverse()
      .map(f => {
        const full = path.join(BACKUP_DIR(), f);
        return { name: f, size: fs.statSync(full).size, path: full };
      });
  } catch (e) { return []; }
});

ipcMain.handle('backup:read', (e, name) => {
  try {
    const safe = path.basename(name); // защита от ../
    const raw = fs.readFileSync(path.join(BACKUP_DIR(), safe), 'utf8');
    return { ok: true, data: JSON.parse(raw) };
  } catch (err) { return { ok: false, error: String(err) }; }
});

ipcMain.handle('data:path', () => DATA_FILE());
ipcMain.handle('backup:openDir', () => { shell.openPath(BACKUP_DIR()); return true; });

// ---------- IPC: уведомления ----------
ipcMain.handle('app:notify', (e, { title, body }) => {
  try {
    if (!Notification.isSupported()) return false;
    const n = new Notification({ title, body, icon: path.join(__dirname, 'assets', 'icon.png'), silent: false });
    n.on('click', () => {
      if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
    });
    n.show();
    return true;
  } catch (err) { return false; }
});

// ---------- app lifecycle ----------
app.whenReady().then(() => {
  ensureDirs();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
