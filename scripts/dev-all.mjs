import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const processes = [];

function startProcess(name, command, args) {
  console.log(`[${name}] Starting...`);
  const child = spawn(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: false,
  });

  child.on('error', (err) => {
    console.error(`[${name}] Failed to start:`, err);
  });

  child.on('exit', (code, signal) => {
    console.log(`[${name}] Exited with code ${code} (${signal || 'clean'})`);
  });

  processes.push(child);
  return child;
}

// 1. Next.js on port 3000 (opt-in HTTPS via DEV_HTTPS=1)
const nextArgs = [
  'node_modules/next/dist/bin/next',
  'dev',
  '--turbopack',
  ...(process.env.DEV_HTTPS === '1' ? ['--experimental-https'] : []),
  '-p',
  '3000',
  '-H',
  '0.0.0.0',
];
startProcess('NEXT :3000', process.execPath, nextArgs);

// 2. SuperSplat Gaussian Splat Editor on port 3002
startProcess('SPLAT :3002', 'node', ['scripts/serve-supersplat.mjs']);

function shutdown() {
  console.log('Shutting down all development servers...');
  for (const proc of processes) {
    try {
      proc.kill('SIGINT');
    } catch (e) {
      // ignore
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
