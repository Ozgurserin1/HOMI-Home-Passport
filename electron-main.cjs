
const { app, BrowserWindow } = require('electron');
const express = require('express');
const path = require('node:path');
const http = require('node:http');

let mainWindow;
let server;

async function startServer() {
  const webApp = express();
  const distPath = path.join(__dirname, 'dist');

  webApp.use(express.static(distPath));

  webApp.get(/.*/, (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });

  server = http.createServer(webApp);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(38471, '127.0.0.1', resolve);
  });

  return server.address().port;
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 430,
    height: 850,
    minWidth: 390,
    minHeight: 700,
    autoHideMenuBar: true,
    backgroundColor: '#080512',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    const port = await startServer();
    createWindow(port);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow(port);
      }
    });
  } catch (error) {
    console.error('HOMI startup error:', error);
    app.quit();
  }
});

app.on('before-quit', () => {
  if (server) {
    server.close();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
