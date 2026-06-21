'use strict';

const fs = require('fs/promises');
const path = require('path');
const { getSystemInfo } = require('./sysInfo');
const { WORKSPACE_DIR } = require('./config');

const SNAPSHOTS_DIR = path.join(WORKSPACE_DIR, '.snapshots');

async function takeSnapshot(label = 'manual') {
  try {
    await fs.mkdir(SNAPSHOTS_DIR, { recursive: true });
    const info = getSystemInfo({ verbose: true });
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `snapshot-${timestamp}-${label}.json`;
    const targetPath = path.join(SNAPSHOTS_DIR, filename);

    await fs.writeFile(targetPath, JSON.stringify(info, null, 2), 'utf8');
    return { ok: true, path: targetPath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function listSnapshots() {
  try {
    await fs.mkdir(SNAPSHOTS_DIR, { recursive: true });
    const files = await fs.readdir(SNAPSHOTS_DIR);
    const snapshots = files.filter(f => f.endsWith('.json')).map(f => ({
      filename: f,
      path: path.join(SNAPSHOTS_DIR, f),
    }));
    return { ok: true, snapshots };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

module.exports = { takeSnapshot, listSnapshots };