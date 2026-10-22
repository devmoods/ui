import { type NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The library repo has its own lockfile. Keep Next.js inside this folder.
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
};

export default nextConfig;
