import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const isReverseProxied =
  fs.existsSync('/etc/nginx/nginx.conf') &&
  Boolean(process.env.APPLET_ID || process.env.CONTROL_PLANE_PORT || process.env.NGINX_PORT);

const rawPort = Number(process.env.PORT || 3000);
const nginxPort = Number(process.env.NGINX_PORT || 8080);
const controlPlanePort = Number(process.env.CONTROL_PLANE_PORT || 8000);
const PUBLIC_PORT =
  isReverseProxied && (rawPort === nginxPort || rawPort === controlPlanePort)
    ? Number(process.env.DEFAULT_APP_PORT || 3000)
    : rawPort;
const CERT_DIR = path.resolve(process.cwd(), 'certificates');
const KEY_PATH = path.join(CERT_DIR, 'localhost-key.pem');
const CERT_PATH = path.join(CERT_DIR, 'localhost.pem');

const extraArgs = process.argv.slice(2);
const nextEntryCandidates = [
  path.resolve(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next'),
  path.resolve(process.cwd(), 'node_modules', '.bin', 'next'),
];

function waitForNextEntry(timeoutMs = 20000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      for (const candidate of nextEntryCandidates) {
        if (fs.existsSync(candidate)) {
          resolve(candidate);
          return;
        }
      }
      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error('Next.js binary not found in node_modules. Run npm install first.'));
        return;
      }
      setTimeout(check, 250);
    };
    check();
  });
}

function findMkcertBinary() {
  const candidates = [
    process.env.MKCERT_BIN,
    '/root/.cache/mkcert/mkcert-v1.4.4-linux-amd64',
    '/usr/local/bin/mkcert',
    '/usr/bin/mkcert',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function ensureLocalCertificates() {
  if (fs.existsSync(KEY_PATH) && fs.existsSync(CERT_PATH)) {
    return;
  }

  fs.mkdirSync(CERT_DIR, { recursive: true });
  const mkcertBin = findMkcertBinary();

  if (mkcertBin) {
    try {
      execFileSync(
        mkcertBin,
        ['-key-file', KEY_PATH, '-cert-file', CERT_PATH, 'localhost', '127.0.0.1', '::1'],
        { stdio: 'pipe', timeout: 15000 }
      );
      if (fs.existsSync(KEY_PATH) && fs.existsSync(CERT_PATH)) {
        return;
      }
    } catch {
      // Fall back to OpenSSL self-signed certificate if mkcert is unavailable
    }
  }

  try {
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-sha256',
        '-days',
        '365',
        '-keyout',
        KEY_PATH,
        '-out',
        CERT_PATH,
        '-subj',
        '/CN=localhost',
        '-addext',
        'subjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1',
      ],
      { stdio: 'pipe', timeout: 15000 }
    );
  } catch {
    // Let Next.js handle fallback certificate generation if openssl is unavailable
  }
}

function buildNextArgs(port, host, useHttps) {
  const args = ['dev', '-p', String(port), '-H', host];
  if (useHttps) {
    args.push('--experimental-https');
    if (fs.existsSync(KEY_PATH) && fs.existsSync(CERT_PATH)) {
      args.push('--experimental-https-key', KEY_PATH, '--experimental-https-cert', CERT_PATH);
    }
  }
  return [...args, ...extraArgs];
}

const useHttps = !isReverseProxied;
if (useHttps) {
  ensureLocalCertificates();
}

const existingNodeOptions = (process.env.NODE_OPTIONS || '')
  .replace(/--max-old-space-size=\d+/g, '')
  .trim();
const heapLimitMb = isReverseProxied ? 1280 : 2048;
const boundedNodeOptions = `${existingNodeOptions} --max-old-space-size=${heapLimitMb}`.trim();
const defaultThreads = isReverseProxied ? '2' : '4';

const env = {
  ...process.env,
  PORT: String(PUBLIC_PORT),
  NEXT_HTTPS_LOCAL: useHttps ? 'true' : 'false',
  NEXT_TELEMETRY_DISABLED: '1',
  NODE_OPTIONS: boundedNodeOptions,
  RAYON_NUM_THREADS: process.env.RAYON_NUM_THREADS || defaultThreads,
  TOKIO_WORKER_THREADS: process.env.TOKIO_WORKER_THREADS || defaultThreads,
  UV_THREADPOOL_SIZE: process.env.UV_THREADPOOL_SIZE || defaultThreads,
};

waitForNextEntry()
  .then((nextEntry) => {
    const useNodeExec = nextEntry.endsWith(path.join('dist', 'bin', 'next'));
    const cmd = useNodeExec ? process.execPath : nextEntry;
    const args = useNodeExec
      ? [nextEntry, ...buildNextArgs(PUBLIC_PORT, '0.0.0.0', useHttps)]
      : buildNextArgs(PUBLIC_PORT, '0.0.0.0', useHttps);

    const child = spawn(cmd, args, {
      stdio: 'inherit',
      env,
    });

    const shutdown = (signal) => {
      if (!child.killed) child.kill(signal);
    };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    child.on('error', (err) => {
      console.error('[dev-https] Failed to start Next.js:', err.message);
      process.exit(1);
    });
    child.on('exit', (code) => process.exit(code ?? 0));
  })
  .catch((err) => {
    console.error('[dev-https]', err.message);
    process.exit(1);
  });
