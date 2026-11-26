import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "20mb" }, // photos from phone cameras
  },
  poweredByHeader: false,
};

export default nextConfig;
