const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('weex', {
  setTitlebar: (o) => ipcRenderer.send('titlebar', o),
  onOpenTab: (cb) => ipcRenderer.on('open-tab', (_, url) => cb(url))
});
