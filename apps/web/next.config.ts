import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@cricnexa/shared'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
