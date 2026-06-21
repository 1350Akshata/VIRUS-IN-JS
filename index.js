'use strict';

const { getSystemInfo } = require('./sysInfo');
const fileManager = require('./fileManager');
const snapshot = require('./snapshot');
const watcher = require('./watcher');

async function handleCommand() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    console.log(`
  Enterprise Security CLI Aggregator Tools
  =========================================
  Usage:
    node index.js diagnose               Retrieve core system health telemetry
    node index.js manage create <f> <c>  Write verified sandboxed workspace files
    node index.js manage read <f>       Stream verified sandboxed target files
    node index.js snapshot take          Generate timestamped metrics snapshot
    node index.js watch                  Initialize background system observers
    `);
    return;
  }

  try {
    switch (command) {
      case 'diagnose': {
        const info = getSystemInfo({ verbose: args.includes('--verbose') });
        console.log(JSON.stringify(info, null, 2));
        break;
      }
      case 'manage': {
        const sub = args[1];
        const file = args[2];
        if (sub === 'create') {
          const content = args[3] || '';
          const res = await fileManager.createFile(file, content);
          console.log(JSON.stringify(res));
        } else if (sub === 'read') {
          const res = await fileManager.readFile(file);
          console.log(JSON.stringify(res));
        } else {
          console.log('Unknown execution context.');
        }
        break;
      }
      case 'snapshot': {
        const res = await snapshot.takeSnapshot();
        console.log(JSON.stringify(res));
        break;
      }
      case 'watch': {
        const res = watcher.startWatcher((evt) => {
          console.log(`[LIVE CHANGE EVENT]: ${JSON.stringify(evt)}`);
        });
        console.log(JSON.stringify(res));
        // Keep active for 5 seconds for visual verification
        setTimeout(() => {
          watcher.stopWatcher();
          process.exit(0);
        }, 5000);
        break;
      }
      default:
        console.error('Unknown application command context input.');
        process.exitCode = 1;
    }
  } catch (error) {
    console.error(JSON.stringify({ ok: false, error: error.message }));
    process.exitCode = 1;
  }
}

handleCommand();