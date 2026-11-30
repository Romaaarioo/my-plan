// Мост между безопасным рендерером иmain-процессом
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (data) => ipcRenderer.invoke('data:save', data),
  saveSync: (data) => ipcRenderer.sendSync('data:save-sync', data),
  exportData: (data) => ipcRenderer.invoke('data:export', data),
  importData: () => ipcRenderer.invoke('data:import'),
  backupList: () => ipcRenderer.invoke('backup:list'),
  backupRead: (name) => ipcRenderer.invoke('backup:read', name),
  dataPath: () => ipcRenderer.invoke('data:path'),
  openBackupDir: () => ipcRenderer.invoke('backup:openDir'),
  notify: (title, body) => ipcRenderer.invoke('app:notify', { title, body })
});
