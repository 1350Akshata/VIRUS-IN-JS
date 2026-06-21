'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const path = require('path');

const { WORKSPACE_DIR } = require('./config');
const sysInfo = require('./sysInfo');
const fileManager = require('./fileManager');
const snapshot = require('./snapshot');
const watcher = require('./watcher');

test('System Metrics Isolation Tests', () => {
  const standard = sysInfo.getSystemInfo({ verbose: false });
  assert.ok(standard.os.platform);
  assert.equal(standard.environment.PATH, undefined);

  const verbose = sysInfo.getSystemInfo({ verbose: true });
  assert.ok(verbose.environment.PATH);
});

test('Workspace Boundary Enforcements & Failures', async () => {
  const traversalResult = await fileManager.createFile('../../../etc/passwd', 'malicious payload');
  assert.equal(traversalResult.ok, false);
  assert.match(traversalResult.error, /Path traversal restriction/);

  const nullByteResult = await fileManager.createFile('bad\0file.txt', 'content');
  assert.equal(nullByteResult.ok, false);
  assert.match(nullByteResult.error, /Null byte detected/);
});

test('File Architecture Lifecycle Operations', async () => {
  const filename = 'validated-spec.txt';
  const data = 'Production systems integration payload verification matrix.';

  const createRes = await fileManager.createFile(filename, data);
  assert.equal(createRes.ok, true);

  const readRes = await fileManager.readFile(filename);
  assert.equal(readRes.ok, true);
  assert.equal(readRes.content, data);

  const delRes = await fileManager.deleteFile(filename);
  assert.equal(delRes.ok, true);
  assert.equal(delRes.deleted, true);
});

test('File Lifecycle Watcher Interface', () => {
  const initRes = watcher.startWatcher(() => {});
  assert.equal(initRes.ok, true);

  const duplicateRes = watcher.startWatcher(() => {});
  assert.equal(duplicateRes.ok, true);

  const termRes = watcher.stopWatcher();
  assert.equal(termRes.ok, true);
});

test('System Environment State Snapshots Engine', async () => {
  const snapRes = await snapshot.takeSnapshot('unit-test');
  assert.equal(snapRes.ok, true);
  assert.ok(snapRes.path);

  const listRes = await snapshot.listSnapshots();
  assert.equal(listRes.ok, true);
  assert.ok(listRes.snapshots.length > 0);

  // Cleanup
  await fs.unlink(snapRes.path);
});