'use strict';

const os = require('os');

const SAFE_ENV_KEYS = ['NODE_ENV', 'TZ', 'LANG'];
const EXTENDED_ENV_KEYS = ['PATH', 'USER', 'USERNAME', 'SHELL', 'TERM'];

function sanitize(val) {
  if (val === undefined || val === null || val === '') return 'N/A';
  return val;
}

function getSystemInfo(options = {}) {
  const includeSensitive = !!options.verbose;
  const envData = {};

  const keysToCollect = includeSensitive ? [...SAFE_ENV_KEYS, ...EXTENDED_ENV_KEYS] : SAFE_ENV_KEYS;
  for (const key of keysToCollect) {
    envData[key] = sanitize(process.env[key]);
  }

  return {
    os: {
      platform: sanitize(os.platform()),
      release: sanitize(os.release()),
      type: sanitize(os.type()),
    },
    cpu: {
      architecture: sanitize(os.arch()),
      count: os.cpus().length,
      model: os.cpus()[0]?.model || 'N/A',
    },
    resources: {
      totalMemoryBytes: os.totalmem(),
      freeMemoryBytes: os.freemem(),
      loadAverage: os.loadavg(),
      uptimeSeconds: os.uptime(),
    },
    environment: envData,
  };
}

module.exports = { getSystemInfo };