import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      'framer-motion',
      '@codemirror/view',
      '@codemirror/state',
      '@codemirror/language',
    ],
  },
};

export default nextConfig;
