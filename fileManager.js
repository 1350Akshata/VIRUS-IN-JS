'use strict';

const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { WORKSPACE_DIR, DEFAULT_ENCODING, MAX_FILE_BYTES } = require('./config');
const logger = require('./logger');

const INTEGRITY_FILE = path.join(WORKSPACE_DIR, '.integrity.json');

function assertPathSafety(targetPath) {
  const resolved = path.resolve(WORKSPACE_DIR, targetPath);
  const normalizedTarget = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  
  if (normalizedTarget.includes('\0')) {
    throw new Error('Path traversal restriction: Null byte detected.');
  }
  if (normalizedTarget !== WORKSPACE_DIR && !normalizedTarget.startsWith(WORKSPACE_DIR + path.sep)) {
    throw new Error('Path traversal restriction: Target is outside allowed directory sandbox.');
  }
  return normalizedTarget;
}

async function verifySymlinkSafety(resolvedPath) {
  try {
    const stat = await fs.lstat(resolvedPath);
    if (stat.isSymbolicLink()) {
      throw new Error('Security restriction: Symbolic links are blocked.');
    }
    return stat;
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

async function createFile(filePath, content = '', options = {}) {
  const action = 'createFile';
  try {
    const target = assertPathSafety(filePath);
    await verifySymlinkSafety(target);

    if (Buffer.byteLength(content, DEFAULT_ENCODING) > MAX_FILE_BYTES) {
      throw new Error(`File size limit exceeded. Maximum size is ${MAX_FILE_BYTES} bytes.`);
    }

    if (options.dryRun) {
      return { ok: true, action, dryRun: true };
    }

    await fs.mkdir(path.dirname(target), { recursive: true });
    const tempPath = `${target}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tempPath, content, DEFAULT_ENCODING);
    await fs.rename(tempPath, target);

    logger.info('File created successfully', { path: filePath });
    await updateIntegrityManifest(filePath, content);
    return { ok: true, action, path: filePath };
  } catch (err) {
    logger.error('File creation failed', { path: filePath, error: err.message });
    return { ok: false, action, error: err.message };
  }
}

async function readFile(filePath) {
  const action = 'readFile';
  try {
    const target = assertPathSafety(filePath);
    await verifySymlinkSafety(target);

    const stat = await fs.stat(target);
    if (stat.size > MAX_FILE_BYTES) {
      throw new Error(`File size limit exceeded. Maximum size is ${MAX_FILE_BYTES} bytes.`);
    }

    const content = await fs.readFile(target, DEFAULT_ENCODING);
    return { ok: true, action, content };
  } catch (err) {
    return { ok: false, action, error: err.message };
  }
}

async function updateFile(filePath, content = '', options = {}) {
  const action = 'updateFile';
  try {
    const target = assertPathSafety(filePath);
    await verifySymlinkSafety(target);

    if (options.dryRun) return { ok: true, action, dryRun: true };

    try {
      const oldContent = await fs.readFile(target, DEFAULT_ENCODING);
      const bakPath = `${target}.${Date.now()}.bak`;
      await fs.writeFile(bakPath, oldContent, DEFAULT_ENCODING);
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }

    const tempPath = `${target}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tempPath, content, DEFAULT_ENCODING);
    await fs.rename(tempPath, target);

    await updateIntegrityManifest(filePath, content);
    return { ok: true, action };
  } catch (err) {
    return { ok: false, action, error: err.message };
  }
}

async function deleteFile(filePath) {
  const action = 'deleteFile';
  try {
    const target = assertPathSafety(filePath);
    await verifySymlinkSafety(target);

    await fs.unlink(target);
    await removeFromIntegrityManifest(filePath);
    return { ok: true, action, deleted: true };
  } catch (err) {
    if (err.code === 'ENOENT') {
      return { ok: true, action, deleted: false, note: 'File did not exist.' };
    }
    return { ok: false, action, error: err.message };
  }
}

async function listFiles() {
  const action = 'listFiles';
  try {
    const entries = await fs.readdir(WORKSPACE_DIR, { withFileTypes: true });
    const files = entries.filter(e => e.isFile()).map(e => e.name);
    return { ok: true, action, files };
  } catch (err) {
    return { ok: false, action, error: err.message };
  }
}

async function updateIntegrityManifest(filePath, content) {
  try {
    let manifest = {};
    try {
      const raw = await fs.readFile(INTEGRITY_FILE, 'utf8');
      manifest = JSON.parse(raw);
    } catch {}
    const hash = crypto.createHash('sha256').update(content).digest('hex');
    manifest[filePath] = { hash, updatedAt: new Date().toISOString() };
    await fs.writeFile(INTEGRITY_FILE, JSON.stringify(manifest, null, 2));
  } catch {}
}

async function removeFromIntegrityManifest(filePath) {
  try {
    try {
      const raw = await fs.readFile(INTEGRITY_FILE, 'utf8');
      const manifest = JSON.parse(raw);
      delete manifest[filePath];
      await fs.writeFile(INTEGRITY_FILE, JSON.stringify(manifest, null, 2));
    } catch {}
  } catch {}
}

module.exports = {
  createFile,
  readFile,
  updateFile,
  deleteFile,
  listFiles,
};