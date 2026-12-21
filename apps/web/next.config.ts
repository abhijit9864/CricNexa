import type { NextConfig } from 'next';

const API_ORIGIN = process.env.BACKEND_URL || 'http://localhost:3001';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@cricnexa/shared'],
  images: {
    unoptimized: true,
  },
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${API_ORIGIN}/api/v1/:path*`,
      },
      {
        source: '/socket.io/',
        destination: `${API_ORIGIN}/socket.io/`,
      },
      {
        source: '/socket.io/:path*',
        destination: `${API_ORIGIN}/socket.io/:path*`,
      },
    ];
  },
};

export default nextConfig;
