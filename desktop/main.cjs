'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { app, BrowserWindow, dialog, Menu, session, shell } = require('electron');

const APP_ORIGIN_PREFIX = 'http://127.0.0.1';
const PACKAGED_DIST_DIR = path.resolve(__dirname, 'dist');
const DEV_DIST_DIR = path.resolve(__dirname, '..', 'dist');
const FALLBACK_DIST_DIR = path.resolve(process.resourcesPath || __dirname, 'dist');
const CONSENT_FILE_NAME = 'terms-consent-v1.json';

let autoUpdater = null;
try {
  autoUpdater = require('electron-updater').autoUpdater;
} catch {
  autoUpdater = null;
}

let updateCheckManual = false;

function setupAutoUpdater() {
  if (!autoUpdater || !app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-not-available', () => {
    if (updateCheckManual) {
      updateCheckManual = false;
      dialog.showMessageBox({
        type: 'info',
        title: 'Sraonex Studio Updates',
        message: 'You are up to date',
        detail: `Sraonex Studio ${app.getVersion()} is the latest version.`,
        buttons: ['OK'],
        noLink: true,
      });
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    updateCheckManual = false;
    const versionLabel = info && info.version ? `v${info.version}` : 'a new version';
    dialog
      .showMessageBox({
        type: 'info',
        title: 'Update Ready — Sraonex Studio',
        message: `Sraonex Studio ${versionLabel} has finished downloading.`,
        detail: 'Restart now to install the update. Your saved scenes and imported models are kept safe.',
        buttons: ['Restart & Update', 'Later'],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      })
      .then((res) => {
        if (res.response === 0) {
          autoUpdater.quitAndInstall(false, true);
        }
      })
      .catch(() => {});
  });

  autoUpdater.on('error', () => {
    if (updateCheckManual) {
      updateCheckManual = false;
      dialog.showMessageBox({
        type: 'warning',
        title: 'Update Check Unavailable',
        message: 'Could not check for updates right now.',
        detail: 'Make sure you are connected to the internet and try again later.',
        buttons: ['OK'],
        noLink: true,
      });
    }
  });
}

function checkForUpdates(manual = false) {
  if (!autoUpdater || !app.isPackaged) {
    if (manual) {
      dialog.showMessageBox({
        type: 'info',
        title: 'Updates',
        message: 'Auto-updates run in installed desktop releases.',
        buttons: ['OK'],
        noLink: true,
      });
    }
    return;
  }
  updateCheckManual = manual;
  autoUpdater.checkForUpdates().catch(() => {
    updateCheckManual = false;
  });
}

async function ensureTermsAccepted() {
  const consentPath = path.join(app.getPath('userData'), CONSENT_FILE_NAME);
  try {
    if (fs.existsSync(consentPath)) {
      const parsed = JSON.parse(fs.readFileSync(consentPath, 'utf8'));
      if (parsed && parsed.accepted === true) return true;
    }
  } catch {
    // Re-prompt safely if consent file is unreadable
  }

  const result = await dialog.showMessageBox({
    type: 'info',
    title: 'Sraonex Studio — Terms & Permissions',
    message: 'Welcome to Sraonex Studio Desktop',
    detail:
      'Before opening the studio, please review how Sraonex Studio handles your data and permissions:\n\n' +
      '• Local storage: Scenes, floor plans, and imported Blender files stay on your computer.\n' +
      '• Optional Camera & Mic: Only requested if you join a Live Studio Room with voice/video.\n' +
      '• Optional Network: Used only for Live Rooms or your own Gemini BYOK API key.\n' +
      '• Zero tracking: No ads, analytics, or bundled API keys.\n\n' +
      'By clicking "Agree & Open Studio", you accept the Terms & Conditions included in LICENSE.txt.',
    buttons: ['Agree & Open Studio', 'Exit'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  });

  if (result.response !== 0) {
    return false;
  }

  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(
      consentPath,
      JSON.stringify({ accepted: true, version: '1.0.2', acceptedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );
  } catch {
    // Non-fatal if profile is read-only
  }
  return true;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};

function resolveDistDir() {
  for (const candidate of [PACKAGED_DIST_DIR, DEV_DIST_DIR, FALLBACK_DIST_DIR]) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) return candidate;
  }
  return PACKAGED_DIST_DIR;
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function startLocalStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const method = req.method || 'GET';
      if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method Not Allowed');
        return;
      }

      const rawUrl = (req.url || '/').split('?')[0];
      let decodedPath = '/';
      try {
        decodedPath = decodeURIComponent(rawUrl);
      } catch {
        res.writeHead(400);
        res.end('Bad Request');
        return;
      }

      // Desktop offline health endpoint
      if (decodedPath === '/api/health') {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ ok: true, desktop: true, offlineReady: true }));
        return;
      }

      const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
      const safeRoot = path.resolve(rootDir);
      let filePath = path.resolve(safeRoot, relPath);

      // Block directory traversal outside bundled dist/
      if (filePath !== safeRoot && !filePath.startsWith(safeRoot + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      const existsAsFile =
        fs.existsSync(filePath) && fs.statSync(filePath).isFile();

      if (!existsAsFile) {
        // SPA fallback for client routes (e.g. /download)
        if (!path.extname(relPath)) {
          filePath = path.join(safeRoot, 'index.html');
        } else {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' blob: data: ws: wss: https:; font-src 'self' data:; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none';",
      });

      if (method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    });

    const PREFERRED_PORT = 47821;
    let triedFallback = false;
    const onListening = () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Could not bind loopback port.'));
        return;
      }
      resolve({ server, url: `${APP_ORIGIN_PREFIX}:${addr.port}` });
    };
    server.on('error', (err) => {
      if (!triedFallback && err && err.code === 'EADDRINUSE') {
        triedFallback = true;
        server.listen(0, '127.0.0.1', onListening);
        return;
      }
      reject(err);
    });
    // Prefer a fixed loopback port so localStorage/IndexedDB persist across restarts (never exposed to LAN)
    server.listen(PREFERRED_PORT, '127.0.0.1', onListening);
  });
}

let staticServer = null;
let mainWindow = null;

function buildAppMenu(appUrl) {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Open Studio',
          accelerator: 'CmdOrCtrl+1',
          click: () => mainWindow?.loadURL(`${appUrl}/studio`),
        },
        {
          label: 'Desktop Releases & Checksums',
          accelerator: 'CmdOrCtrl+2',
          click: () => mainWindow?.loadURL(`${appUrl}/download`),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    { role: 'windowMenu' },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Check for Updates…',
          click: () => checkForUpdates(true),
        },
        { type: 'separator' },
        {
          label: 'Creator Profile',
          click: () => shell.openExternal('https://sravannkumar.vercel.app/'),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow() {
  const distDir = resolveDistDir();
  const started = await startLocalStaticServer(distDir);
  staticServer = started.server;
  const appUrl = started.url;

  // Harden permission requests: allow camera/mic for optional WebRTC rooms, deny the rest
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = permission === 'media' || permission === 'clipboard-sanitized-write';
    callback(allowed);
  });

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    title: 'Sraonex Studio',
    backgroundColor: '#16171A',
    ...(fs.existsSync(path.join(distDir, 'pwa-512x512.png'))
      ? { icon: path.join(distDir, 'pwa-512x512.png') }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  // Restrict external links to HTTPS opened in default OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Block navigation away from loopback origin
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!targetUrl.startsWith(appUrl)) {
      event.preventDefault();
      if (isSafeExternalUrl(targetUrl)) {
        shell.openExternal(targetUrl);
      }
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  buildAppMenu(appUrl);
  await mainWindow.loadURL(`${appUrl}/studio`);
}

// Single-instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    const accepted = await ensureTermsAccepted();
    if (!accepted) {
      app.quit();
      return;
    }

    createWindow()
      .then(() => {
        setupAutoUpdater();
        // Check silently 5s after startup when online
        setTimeout(() => checkForUpdates(false), 5000);
      })
      .catch((err) => {
        console.error('Failed to launch Sraonex Studio:', err.message);
        app.quit();
      });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        void createWindow();
      }
    });
  });
}

app.on('window-all-closed', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
