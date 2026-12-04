import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Let the dev server be opened from other devices on the local network
  // (e.g. http://192.168.1.5:3000). Without this, Next blocks dev assets and
  // HMR for non-localhost origins and pages never hydrate.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
