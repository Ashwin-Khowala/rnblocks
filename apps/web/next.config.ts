import type { NextConfig } from "next";
import path from "node:path";

const posthogRegion =
  process.env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "eu" : "us";
const posthogIngestHost = `https://${posthogRegion}.i.posthog.com`;
const posthogAssetsHost = `https://${posthogRegion}-assets.i.posthog.com`;

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true,
  transpilePackages: ["@rnblocks/registry", "@rnblocks/ui", "react-native-svg"],
  webpack: (config) => {
    config.resolve = config.resolve || {};
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      "react-native$": "react-native-web",
      "react-native-svg$": path.resolve(__dirname, "lib/react-native-svg-web.js"),
      "@react-native/assets-registry/registry": path.resolve(__dirname, "lib/assets-registry-mock.js"),
      "@react-native/assets-registry": path.resolve(__dirname, "lib/assets-registry-mock.js"),
    };
    config.resolve.extensions = [
      ".web.js",
      ".web.jsx",
      ".web.ts",
      ".web.tsx",
      ...(config.resolve.extensions || []),
    ];
    return config;
  },
  turbopack: {
    resolveAlias: {
      "react-native": "react-native-web",
      "react-native-svg": "./lib/react-native-svg-web.js",
      "@react-native/assets-registry/registry": "./lib/assets-registry-mock.js",
      "@react-native/assets-registry": "./lib/assets-registry-mock.js",
    },
  },
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: `${posthogAssetsHost}/static/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `${posthogIngestHost}/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/block/:slug",
        destination: "/blocks/:slug",
        permanent: true,
      },
      {
        source: "/block",
        destination: "/blocks",
        permanent: true,
      },
      {
        source: "/dashboard/:path*",
        destination: "/contribute",
        permanent: false,
      },
      {
        source: "/dashboard",
        destination: "/contribute",
        permanent: false,
      },
      {
        source: "/submit",
        destination: "/contribute",
        permanent: false,
      },
      {
        source: "/screens",
        destination: "/blocks",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;

