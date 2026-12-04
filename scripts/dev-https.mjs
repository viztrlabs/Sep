import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';

const PUBLIC_PORT = Number(process.env.PORT || 3000);
const UPSTREAM_HTTPS_PORT = Number(process.env.NEXT_INTERNAL_HTTPS_PORT || PUBLIC_PORT + 1);
const CERT_DIR = path.resolve(process.cwd(), 'certificates');
const KEY_PATH = path.join(CERT_DIR, 'localhost-key.pem');
const CERT_PATH = path.join(CERT_DIR, 'localhost.pem');

const isReverseProxied =
  Boolean(process.env.APPLET_ID) && fs.existsSync('/etc/nginx/nginx.conf');

const extraArgs = process.argv.slice(2);
const nextBin = path.resolve(process.cwd(), 'node_modules', '.bin', 'next');

function buildNextArgs(port, host) {
  const args = ['dev', '--turbopack', '--experimental-https', '-p', String(port), '-H', host];
  if (fs.existsSync(KEY_PATH) && fs.existsSync(CERT_PATH)) {
    args.push('--experimental-https-key', KEY_PATH, '--experimental-https-cert', CERT_PATH);
  }
  return [...args, ...extraArgs];
}

function waitForPort(port, host, timeoutMs = 30000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const sock = net.connect({ port, host });
      sock.once('connect', () => {
        sock.destroy();
        resolve();
      });
      sock.once('error', () => {
        sock.destroy();
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error(`Timed out waiting for Next.js HTTPS server on ${host}:${port}`));
          return;
        }
        setTimeout(attempt, 150);
      });
    };
    attempt();
  });
}

function pipeBiDirectional(a, b) {
  a.setNoDelay(true);
  b.setNoDelay(true);
  a.on('error', () => b.destroy());
  b.on('error', () => a.destroy());
  a.on('close', () => b.destroy());
  b.on('close', () => a.destroy());
  a.pipe(b);
  b.pipe(a);
}

const env = {
  ...process.env,
  NEXT_HTTPS_LOCAL: 'true',
};

if (!isReverseProxied) {
  const child = spawn(nextBin, buildNextArgs(PUBLIC_PORT, '0.0.0.0'), {
    stdio: 'inherit',
    env,
  });

  const shutdown = (signal) => {
    if (!child.killed) child.kill(signal);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  child.on('exit', (code) => process.exit(code ?? 0));
} else {
  const child = spawn(nextBin, buildNextArgs(UPSTREAM_HTTPS_PORT, '127.0.0.1'), {
    stdio: 'inherit',
    env,
  });

  const activeSockets = new Set();
  const muxServer = net.createServer({ pauseOnConnect: true }, (clientSocket) => {
    activeSockets.add(clientSocket);
    clientSocket.once('close', () => activeSockets.delete(clientSocket));
    clientSocket.on('error', () => {});

    clientSocket.once('data', (firstChunk) => {
      clientSocket.pause();
      const isTlsHandshake = firstChunk.length > 0 && firstChunk[0] === 0x16;

      const upstream = isTlsHandshake
        ? net.connect({ host: '127.0.0.1', port: UPSTREAM_HTTPS_PORT })
        : tls.connect({
            host: '127.0.0.1',
            port: UPSTREAM_HTTPS_PORT,
            rejectUnauthorized: false,
            ALPNProtocols: ['http/1.1'],
          });

      activeSockets.add(upstream);
      upstream.once('close', () => activeSockets.delete(upstream));
      upstream.on('error', () => clientSocket.destroy());

      const startEvent = isTlsHandshake ? 'connect' : 'secureConnect';
      upstream.once(startEvent, () => {
        upstream.write(firstChunk);
        pipeBiDirectional(clientSocket, upstream);
        clientSocket.resume();
      });
    });

    clientSocket.resume();
  });

  muxServer.on('error', (err) => {
    console.error('[dev-https] Proxy listener error:', err);
    if (!child.killed) child.kill('SIGTERM');
    process.exit(1);
  });

  const shutdown = (signal) => {
    for (const sock of activeSockets) {
      sock.destroy();
    }
    muxServer.close();
    if (!child.killed) child.kill(signal);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  child.on('exit', (code) => {
    for (const sock of activeSockets) {
      sock.destroy();
    }
    muxServer.close(() => process.exit(code ?? 0));
  });

  waitForPort(UPSTREAM_HTTPS_PORT, '127.0.0.1')
    .then(() => {
      muxServer.listen(PUBLIC_PORT, '0.0.0.0', () => {
        console.log(
          `[dev-https] Listening on https://localhost:${PUBLIC_PORT} (and reverse-proxy HTTP bridge -> https://127.0.0.1:${UPSTREAM_HTTPS_PORT})`
        );
      });
    })
    .catch((err) => {
      console.error('[dev-https]', err.message);
      if (!child.killed) child.kill('SIGTERM');
      process.exit(1);
    });
}
