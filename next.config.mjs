import path from 'path';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

const isProd = process.env.NODE_ENV === 'production';

const BASELINE_CSP = [
  "default-src 'self'",
  isProd
    ? "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://code.playcanvas.com https://www.googletagmanager.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://code.playcanvas.com https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https://*.supabase.co https://images.unsplash.com https://picsum.photos https:",
  "media-src 'self' data: blob: https://*.supabase.co https:",
  isProd
    ? "connect-src 'self' blob: data: ws: wss: https://*.supabase.co wss://*.supabase.co https://cdn.jsdelivr.net https://code.playcanvas.com https://www.gstatic.com https:"
    : "connect-src 'self' blob: data: ws: wss: http: https:",
  "worker-src 'self' blob:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "frame-src 'self' http://localhost:3487 http://localhost:3002 https: blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  isProd
    ? "frame-ancestors 'self'"
    : "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.usercontent.goog https://localhost.corp.google.com:26001",
].join('; ');

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: BASELINE_CSP },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=()' },
  ...(isProd
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]
    : []),
];

/** @type {(phase: string) => import('next').NextConfig} */
export default function nextConfig(phase) {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    output: 'standalone',
    typescript: {
      ignoreBuildErrors: true,
    },
    eslint: {
      ignoreDuringBuilds: true,
    },
    images: {
      unoptimized: true,
    },
    experimental: {
      optimizePackageImports: ['lucide-react', 'motion', 'framer-motion'],
    },
    turbopack: {
      resolveAlias: {
        three: './node_modules/three',
      },
    },
    webpack(config) {
      config.resolve = config.resolve || {};
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        three: path.resolve(process.cwd(), 'node_modules/three'),
      };
      return config;
    },
    async redirects() {
      return [
        { source: '/privacy', destination: '/privacy-policy', permanent: true },
        { source: '/terms', destination: '/terms-conditions', permanent: true },
        { source: '/studio/animation', destination: '/studio/walkthrough-animation', permanent: true },
        { source: '/studio/walkthrough', destination: '/studio/walkthrough-animation', permanent: true },
        { source: '/vizsplat', destination: '/xr-world/vizsplat', permanent: true },
        { source: '/xr-world/super-splat', destination: '/xr-world/vizsplat', permanent: true },
        { source: '/xr-world/supersplat', destination: '/xr-world/vizsplat', permanent: true },
        { source: '/v2', destination: '/', permanent: true },
        { source: '/app/login', destination: '/login', permanent: true },
        { source: '/app/register', destination: '/signup', permanent: true },
      ];
    },
    async rewrites() {
      return [
        {
          source: '/editor-embed/:path*',
          destination: 'http://localhost:3487/:path*',
        },
        {
          source: '/splat-embed/:path*',
          destination: 'http://localhost:3002/:path*',
        },
      ];
    },
    async headers() {
      return [
        {
          source: '/models/:path*.usdz',
          headers: [
            { key: 'Content-Type', value: 'model/vnd.usdz+zip' },
            { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
          ],
        },
        {
          source: '/models/:path*.glb',
          headers: [
            { key: 'Content-Type', value: 'model/gltf-binary' },
            { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
          ],
        },
        {
          source: '/splats/:path*',
          headers: [
            { key: 'Content-Type', value: 'application/octet-stream' },
            { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
          ],
        },
        {
          source: '/(.*)',
          headers: SECURITY_HEADERS,
        },
      ];
    },
  };
}
