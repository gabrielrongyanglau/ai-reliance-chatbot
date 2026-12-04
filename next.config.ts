import type { NextConfig } from "next";

// Only Qualtrics pages (and this app itself) may embed the app in an iframe.
// Override with FRAME_ANCESTORS on Vercel if your survey runs on another domain.
const frameAncestors = process.env.FRAME_ANCESTORS || "'self' https://*.qualtrics.com";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Content-Security-Policy", value: `frame-ancestors ${frameAncestors}` }],
      },
    ];
  },
};

export default nextConfig;
