'use strict';
// Electron is included in the portable distribution; this app needs no npm.
const { app, BrowserWindow, Menu, protocol, session, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const ORIGIN = 'https://appassets.androidplatform.net';
const GAME_URL = ORIGIN + '/assets/game.html';
app.setName('对议牌');
app.setAppUserModelId('org.councils.deepsea');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
let window;

app.whenReady().then(async () => {
  // The same stable secure origin on both platforms keeps WebGL, storage,
  // Blob audio and inline ES modules working while requests stay offline.
  const gameHtml = fs.readFileSync(path.join(__dirname, 'game.html'));
  protocol.handle('https', request => {
    if (request.url === GAME_URL || request.url.startsWith(GAME_URL + '#')) {
      return new Response(gameHtml, { headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-cache',
        'content-security-policy': "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: data:; style-src 'unsafe-inline' blob: data:; img-src data: blob:; font-src data: blob:; media-src data: blob:; connect-src 'none'; worker-src blob:"
      } });
    }
    return new Response('Offline application', { status: 403 });
  });
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const allowed = details.url.startsWith(ORIGIN + '/') || /^(data|blob):/.test(details.url);
    callback({ cancel: !allowed });
  });
  window = new BrowserWindow({
    title: '对议牌', width: 1440, height: 940, minWidth: 900, minHeight: 620,
    backgroundColor: '#050c16', autoHideMenuBar: true,
    icon: path.join(__dirname, 'councils.ico'),
    webPreferences: {
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      webgl: true, autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false
    }
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '酒馆', submenu: [
      { label: '全屏', accelerator: 'F11', click: () => window.setFullScreen(!window.isFullScreen()) },
      { type: 'separator' }, { label: '退出', accelerator: 'Alt+F4', click: () => window.close() }
    ] }
  ]));
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== GAME_URL && !url.startsWith(GAME_URL + '#')) event.preventDefault();
  });
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { event.preventDefault(); window.setFullScreen(!window.isFullScreen()); }
    if (input.key === 'Escape' && window.isFullScreen()) { event.preventDefault(); window.setFullScreen(false); }
  });
  window.webContents.on('render-process-gone', () => {
    dialog.showErrorBox('游戏进程已停止', '请重新启动对议牌。若频繁发生，请更新显卡驱动。');
  });
  await window.loadURL(GAME_URL);
});
app.on('window-all-closed', () => app.quit());
