const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 760, minHeight: 500,
    backgroundColor: '#14151a',
    title: 'Weex',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#14151a', symbolColor: '#e8e8ee', height: 42 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      contextIsolation: true
    }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'));
}

// ссылки target=_blank внутри страниц открываем в новой вкладке
app.on('web-contents-created', (_, contents) => {
  if (contents.getType() === 'webview') {
    contents.setWindowOpenHandler(({ url }) => {
      win.webContents.send('open-tab', url);
      return { action: 'deny' };
    });
  }
});

ipcMain.on('titlebar', (_, { color, symbolColor }) => {
  if (win && process.platform === 'win32') {
    win.setTitleBarOverlay({ color, symbolColor, height: 42 });
    win.setBackgroundColor(color);
  }
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
