import path from 'path';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

const isProd = process.env.NODE_ENV === 'production';

const BASELINE_CSP_COMMON = [
  "default-src 'self'",
  isProd
    ? "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://www.googletagmanager.com https://apis.google.com https://accounts.google.com https://*.gstatic.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://www.googletagmanager.com https://apis.google.com https://accounts.google.com https://*.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https://*.supabase.co https://images.unsplash.com https://picsum.photos https:",
  "media-src 'self' data: blob: https://*.supabase.co https:",
  isProd
    ? "connect-src 'self' blob: data: ws: wss: https://*.supabase.co wss://*.supabase.co https://cdn.jsdelivr.net https://www.gstatic.com https:"
    : "connect-src 'self' blob: data: ws: wss: http: https:",
  "worker-src 'self' blob:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "frame-src 'self' http://localhost:3002 https://localhost:3002 https: blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

const BASELINE_CSP = [
  ...BASELINE_CSP_COMMON,
  isProd
    ? "frame-ancestors 'self'"
    : "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.usercontent.goog https://localhost.corp.google.com:26001",
].join('; ');

const EXPERIENCE_EMBED_CSP = [
  ...BASELINE_CSP_COMMON,
  'frame-ancestors *',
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

const EXPERIENCE_EMBED_HEADERS = [
  { key: 'Content-Security-Policy', value: EXPERIENCE_EMBED_CSP },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), xr-spatial-tracking=*, accelerometer=*, gyroscope=*, fullscreen=*, microphone=(), geolocation=()' },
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
      optimizePackageImports: ['lucide-react', 'motion'],
    },
    turbopack: {
      resolveAlias: {
        three: './node_modules/three',
        'three/addons': './node_modules/three/examples/jsm/Addons.js',
        'three/addons/*': './node_modules/three/examples/jsm/*',
        'three/examples/jsm/*': './node_modules/three/examples/jsm/*',
        'three/webgpu': './node_modules/three/build/three.webgpu.js',
        'three/tsl': './node_modules/three/build/three.tsl.js',
      },
    },
    webpack(config) {
      const threeDir = path.resolve(process.cwd(), 'node_modules/three');
      config.resolve = config.resolve || {};
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        'three/addons$': path.join(threeDir, 'examples/jsm/Addons.js'),
        'three/addons': path.join(threeDir, 'examples/jsm'),
        'three/examples/jsm': path.join(threeDir, 'examples/jsm'),
        'three/webgpu$': path.join(threeDir, 'build/three.webgpu.js'),
        'three/tsl$': path.join(threeDir, 'build/three.tsl.js'),
        three: threeDir,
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
          source: '/splat-embed/:path*',
          destination: 'https://localhost:3002/:path*',
        },
      ];
    },
    async headers() {
      const SPLAT_IMMUTABLE_HEADERS = [
        { key: 'Content-Type', value: 'application/octet-stream' },
        { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        { key: 'Accept-Ranges', value: 'bytes' },
        { key: 'Vary', value: 'Accept-Encoding' },
        { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
      ];

      return [
        {
          source: '/splat-sw.js',
          headers: [
            { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
            { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
            { key: 'Service-Worker-Allowed', value: '/' },
          ],
        },
        {
          source: '/models/:path*.usdz',
          headers: [
            { key: 'Content-Type', value: 'model/vnd.usdz+zip' },
            { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
            { key: 'Accept-Ranges', value: 'bytes' },
          ],
        },
        {
          source: '/models/:path*.glb',
          headers: [
            { key: 'Content-Type', value: 'model/gltf-binary' },
            { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
            { key: 'Accept-Ranges', value: 'bytes' },
          ],
        },
        {
          source: '/splats/:path*',
          headers: SPLAT_IMMUTABLE_HEADERS,
        },
        {
          source: '/:path*.:ext(spz|SPZ|ply|PLY|splat|SPLAT|ksplat|KSPLAT|sog|SOG|rad|RAD)',
          headers: SPLAT_IMMUTABLE_HEADERS,
        },
        {
          source: '/(.*)',
          headers: SECURITY_HEADERS,
        },
        {
          source: '/experience/:path*',
          headers: EXPERIENCE_EMBED_HEADERS,
        },
      ];
    },
  };
}
