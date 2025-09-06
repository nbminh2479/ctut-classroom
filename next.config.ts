import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  /* config options here */
  devIndicators:false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  webpack: (config: any, { isServer }: { isServer: boolean }) => {
    // Fix for pdf-parse and other packages that might access filesystem
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
        crypto: false,
        buffer: false,
        util: false,
        stream: false,
      }
    }
    
    // Configure externals for server-side modules
    config.externals = config.externals || []
    config.externals.push({
      'fs': 'fs',
      'path': 'path'
    })
    
    return config
  },
};
export default nextConfig;
