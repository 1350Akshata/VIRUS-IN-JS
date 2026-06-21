'use strict';

const path = require('path');

function getSanitizedWorkspace() {
  const base = process.env.WORKSPACE_ROOT 
    ? path.resolve(process.env.WORKSPACE_ROOT) 
    : path.resolve(__dirname);
  return process.platform === 'win32' ? base.toLowerCase() : base;
}

const WORKSPACE_DIR = getSanitizedWorkspace();
const DEFAULT_ENCODING = 'utf8';
const MAX_FILE_BYTES = parseInt(process.env.MAX_FILE_BYTES || '10485760', 10); // 10MB Default

module.exports = {
  WORKSPACE_DIR,
  DEFAULT_ENCODING,
  MAX_FILE_BYTES,
};