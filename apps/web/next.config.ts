import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  transpilePackages: ["@gebere/shared"],
  turbopack: {
    root: path.resolve(__dirname, "../.."),
  },
  async rewrites() {
    const defaultOrigin = process.env.VERCEL_ENV === "production"
      ? "https://gebere360-api.wittywave-0368fb1b.southafricanorth.azurecontainerapps.io"
      : "http://127.0.0.1:5000";
    const apiInternalUrl = (process.env.API_INTERNAL_URL?.trim() || defaultOrigin).replace(/\/+$/, "");
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiInternalUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
