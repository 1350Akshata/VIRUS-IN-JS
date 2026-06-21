'use strict';

const util = require('util');

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const CONFIGURED_LEVEL = String(process.env.LOG_LEVEL || 'info').trim().toLowerCase();
const MAX_LEVEL_IDX = LEVELS[CONFIGURED_LEVEL] !== undefined ? LEVELS[CONFIGURED_LEVEL] : 2;

function formatLog(level, message, meta = {}) {
  const timestamp = new Date().toISOString();
  const payload = { timestamp, level: level.toUpperCase(), message };
  if (Object.keys(meta).length > 0) {
    payload.meta = meta;
  }
  return JSON.stringify(payload);
}

function writeLog(level, message, meta) {
  if (LEVELS[level] <= MAX_LEVEL_IDX) {
    const output = formatLog(level, message, meta);
    if (level === 'error') {
      console.error(output);
    } else {
      console.log(output);
    }
  }
}

module.exports = {
  error: (msg, meta) => writeLog('error', msg, meta),
  warn:  (msg, meta) => writeLog('warn', msg, meta),
  info:  (msg, meta) => writeLog('info', msg, meta),
  debug: (msg, meta) => writeLog('debug', msg, meta),
};