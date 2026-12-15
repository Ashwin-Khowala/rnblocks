import type { NextConfig } from "next";
import path from "node:path";

const posthogRegion =
  process.env.NEXT_PUBLIC_POSTHOG_REGION === "us" ? "us" : "eu";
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
    const endpointRewrites: ReadonlyArray<readonly [string, string, string]> = [
      ["/cfg", "/array", posthogAssetsHost],
      ["/m", "/i/v0/e", posthogIngestHost],
      ["/f", "/flags", posthogIngestHost],
      ["/d", "/decide", posthogIngestHost],
      ["/p", "/e", posthogIngestHost],
      ["/r", "/s", posthogIngestHost],
    ];

    return [
      {
        source: "/rnb-v1/static/:path*",
        destination: `${posthogAssetsHost}/static/:path*`,
      },
      {
        source: "/rnb-v1/array/:path*",
        destination: `${posthogAssetsHost}/array/:path*`,
      },
      ...endpointRewrites.flatMap(([alias, target, host]) => [
        {
          source: `/rnb-v1${alias}`,
          destination: `${host}${target}/`,
        },
        {
          source: `/rnb-v1${alias}/:path*`,
          destination: `${host}${target}/:path*`,
        },
      ]),
      {
        source: "/rnb-v1/:path*",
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

