'use strict';

const { contextBridge } = require('electron');

// Minimal, read-only bridge exposed to the renderer (no Node/fs/ipc primitives leaked)
contextBridge.exposeInMainWorld('sraonexDesktop', Object.freeze({
  isDesktop: true,
  platform: process.platform,
  arch: process.arch,
  appVersion: '1.0.2',
}));
