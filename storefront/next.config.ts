import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bagisto's built-in shop URLs (port 8090 redirects here) → the matching storefront pages.
  async redirects() {
    return [
      { source: "/customer/login", destination: "/login", permanent: true },
      { source: "/customer/register", destination: "/login", permanent: true },
      { source: "/customer/:path+", destination: "/account", permanent: true },
      { source: "/checkout/:path+", destination: "/checkout", permanent: true },
      { source: "/search", destination: "/shop", permanent: true },
    ];
  },
};

export default nextConfig;
