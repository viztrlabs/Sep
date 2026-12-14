import type { NextConfig } from 'next';
import withBundleAnalyzer from '@next/bundle-analyzer';

const nextConfig: NextConfig = {
  output: 'standalone',
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  productionBrowserSourceMaps: false,
  onDemandEntries: {
    maxInactiveAge: 30 * 1000,
    pagesBufferLength: 1,
  },
  experimental: {
    webpackBuildWorker: false,
    cpus: 1,
    webpackMemoryOptimizations: true,
    preloadEntriesOnStart: false,
    optimizePackageImports: [
      'motion',
      'recharts',
      'firebase',
      '@supabase/supabase-js',
      'lucide-react',
      'three',
    ],
  },
  ...(process.env.TURBOPACK
    ? {}
    : {
        webpack: (config, { dev }) => {
          if (dev) {
            config.devtool = false;
            config.cache = false;
            config.watchOptions = {
              ...(config.watchOptions || {}),
              ignored: [
                '**/.git/**',
                '**/node_modules/**',
                '**/.viztr-staging/**',
                '**/public/hosted-spatial/**',
              ],
            };
          }
          return config;
        },
      }),
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'picsum.photos', pathname: '/**' },
      { protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' },
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/**' },
      { protocol: 'https', hostname: '*.r2.cloudflarestorage.com', pathname: '/**' },
      { protocol: 'https', hostname: '*.r2.dev', pathname: '/**' },
      { protocol: 'https', hostname: 'viztr.in', pathname: '/**' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com', pathname: '/**' },
      { protocol: 'https', hostname: 'huggingface.co', pathname: '/**' },
    ],
  },
  async headers() {
    const isDev = process.env.NODE_ENV !== 'production';
    const scriptSrc = isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https: blob:;"
      : "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https: blob:;";
    const connectSrc = isDev
      ? "connect-src 'self' https: wss: wss://localhost:3000 https://localhost:3000 ws://localhost:3000 data: blob:;"
      : "connect-src 'self' https: wss: data: blob:;";

    const cspDirectives = [
      ...(!isDev ? ['upgrade-insecure-requests;'] : []),
      "default-src 'self' https: data: blob:;",
      scriptSrc,
      "style-src 'self' 'unsafe-inline' https:;",
      "img-src 'self' https: data: blob:;",
      "media-src 'self' https: data: blob:;",
      "font-src 'self' https: data:;",
      connectSrc,
      "worker-src 'self' blob:;",
      "frame-src 'self' https:;",
    ];

    const securityHeaders = [
      {
        key: 'Strict-Transport-Security',
        value: 'max-age=63072000; includeSubDomains; preload',
      },
      {
        key: 'Content-Security-Policy',
        value: cspDirectives.join(' '),
      },
    ];

    const spatialCdnHeaders = [
      { key: 'Access-Control-Allow-Origin', value: '*' },
      { key: 'Access-Control-Allow-Methods', value: 'GET, HEAD' },
      { key: 'Access-Control-Allow-Headers', value: '*' },
      {
        key: 'Access-Control-Expose-Headers',
        value: 'ETag, Content-Length, Content-Type, Accept-Ranges',
      },
      { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
    ];

    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/:path((?!api/).*\\.(?:spz|ply|splat|sog|glb|gltf|usdz|hdr|bin|jpg|jpeg|webp|png))',
        headers: spatialCdnHeaders,
      },
      {
        source: '/360-images/:path*',
        headers: spatialCdnHeaders,
      },
      {
        source: '/uploads/:path*',
        headers: spatialCdnHeaders,
      },
      {
        source: '/assets/:path*',
        headers: spatialCdnHeaders,
      },
      {
        source: '/hosted-spatial/:path((?!.*\\.html$).*)',
        headers: spatialCdnHeaders,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/app/super-admin',
        destination: '/admin/dashboard',
        permanent: true,
      },
      {
        source: '/app/admin',
        destination: '/admin/dashboard',
        permanent: true,
      },
      {
        source: '/track',
        destination: '/track-project',
        permanent: true,
      },
      {
        source: '/explore',
        destination: '/experience',
        permanent: true,
      },
      {
        source: '/xr-world/virtual-tour/client/:path*',
        destination: '/virtual-tour/:path*',
        permanent: true,
      },
      {
        source: '/xr-world/supersplat',
        destination: '/xr-world/vizsplat',
        permanent: false,
      },
      {
        source: '/xr-world/super-splat',
        destination: '/xr-world/vizsplat',
        permanent: false,
      },
      {
        source: '/vizsplat',
        destination: '/xr-world/vizsplat',
        permanent: false,
      },
    ];
  },
};

export default process.env.ANALYZE === 'true'
  ? withBundleAnalyzer({
      enabled: true,
      openAnalyzer: false,
    })(nextConfig)
  : nextConfig;
