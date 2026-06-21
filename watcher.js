'use strict';

const fs = require('fs');
const path = require('path');
const { WORKSPACE_DIR } = require('./config');
const logger = require('./logger');

let activeWatcher = null;

function startWatcher(onEvent) {
  if (activeWatcher) {
    return { ok: true, message: 'Watcher is already running.' };
  }

  try {
    activeWatcher = fs.watch(WORKSPACE_DIR, { recursive: true }, (eventType, filename) => {
      if (!filename || filename.startsWith('.') || filename.includes('.tmp')) return;
      
      const payload = { eventType, filename, timestamp: new Date().toISOString() };
      logger.info(`File system event detected: ${eventType} on ${filename}`, payload);
      
      if (typeof onEvent === 'function') {
        onEvent(payload);
      }
    });
    return { ok: true, message: 'Watcher initiated successfully.' };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function stopWatcher() {
  if (activeWatcher) {
    activeWatcher.close();
    activeWatcher = null;
    return { ok: true, message: 'Watcher terminated.' };
  }
  return { ok: true, message: 'Watcher was not running.' };
}

module.exports = { startWatcher, stopWatcher };