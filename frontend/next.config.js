// Conditionally use bundle analyzer if available
let withBundleAnalyzer = (config) => config;
try {
  const bundleAnalyzer = require('@next/bundle-analyzer')({
    enabled: process.env.ANALYZE === 'true',
  });
  withBundleAnalyzer = bundleAnalyzer;
} catch (error) {
  // Bundle analyzer is optional - continue without it if not available
  console.warn('@next/bundle-analyzer not found, skipping bundle analysis');
}

// Extract Supabase hostname from environment variable for image configuration
function getSupabaseHostname() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return null;
  
  try {
    const url = new URL(supabaseUrl);
    return url.hostname;
  } catch {
    return null;
  }
}

const supabaseHostname = getSupabaseHostname();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Optimize bundle size
  swcMinify: true,

  // Optimize on-demand compilation - keep pages in memory longer
  // This prevents recompilation on every page visit
  onDemandEntries: {
    // Keep pages in memory for 5 minutes (instead of 25 seconds)
    // This means once a page is compiled, it stays compiled for 5 minutes
    maxInactiveAge: 5 * 60 * 1000, // 5 minutes (300,000ms)
    // Keep more pages in buffer to avoid recompilation
    // Higher number = more pages stay compiled in memory
    pagesBufferLength: 10, // Increased from 2 to 10
  },

  // Vercel uses its own build system, so we don't set output: 'standalone'
  // But we can enable outputFileTracing for better optimization
  ...(process.env.VERCEL && {
    outputFileTracing: true,
  }),

  // Compress output
  compress: true,

  images: {
    // Add all IPFS gateways for redundancy
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'gateway.pinata.cloud',
      },
      {
        protocol: 'https',
        hostname: 'ipfs.io',
      },
      {
        protocol: 'https',
        hostname: 'cloudflare-ipfs.com',
      },
      {
        protocol: 'https',
        hostname: 'dweb.link',
      },
      {
        protocol: 'https',
        hostname: 'gateway.ipfs.io',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      // Add Supabase hostname dynamically if configured
      ...(supabaseHostname ? [{
        protocol: 'https',
        hostname: supabaseHostname,
      }] : []),
    ],
    // Legacy domains (for backward compatibility)
    domains: ["ipfs.io", "gateway.pinata.cloud", "cloudflare-ipfs.com", "dweb.link", "gateway.ipfs.io", "images.unsplash.com"],
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24, // 24 hours - IPFS content is immutable
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    // Disable optimization for IPFS (images are already optimized, and Next.js can't optimize external images)
    unoptimized: false, // Keep false to use Next.js optimization when possible
  },

  // Optimize for production
  experimental: {
    optimizePackageImports: [
      "@heroicons/react",
      "@headlessui/react",
      "wagmi",
      "viem",
      "lucide-react",
    ],
    // Enable server components optimization
    serverComponentsExternalPackages: [
      "@supabase/supabase-js",
      "isomorphic-dompurify", // Exclude from server-side bundling
    ],
    // Disable optimizeCss to avoid critters dependency issue on Vercel
    // optimizeCss: true,
  },

  webpack: (config, { isServer, webpack }) => {
    if (isServer) {
      // Exclude client-only modules from server bundle
      config.resolve.alias = {
        ...config.resolve.alias,
        "node-localstorage": false,
        "isomorphic-dompurify": false, // Don't bundle on server
      };
    } else {
      // Exclude server-only modules from client bundle
      config.resolve.fallback = {
        ...config.resolve.fallback,
        "@react-native-async-storage/async-storage": false,
        "pino-pretty": false,
        lokijs: false,
        fs: false,
        net: false,
        tls: false,
        crypto: false,
        stream: false,
        http: false,
        https: false,
        zlib: false,
        encoding: false,
        bufferutil: false,
        "utf-8-validate": false,
      };
    }

    // Ignore large optional dependencies and warnings
    config.plugins.push(
      new webpack.IgnorePlugin({
        resourceRegExp: /^(lokijs|@solana|bufferutil|utf-8-validate)$/,
      }),
      new webpack.IgnorePlugin({
        resourceRegExp: /@react-native-async-storage\/async-storage/,
        contextRegExp: /@metamask\/sdk/,
      }),
      new webpack.IgnorePlugin({
        resourceRegExp: /pino-pretty/,
        contextRegExp: /pino/,
      })
    );

    // Disable chunk splitting for middleware (fixes exports error)
    if (isServer) {
      config.optimization = {
        ...config.optimization,
        splitChunks: false,
      };
    } else {
      // Add web3 chunk splitting for client
      // Preserve Next.js defaults and add our custom cacheGroup
      if (config.optimization && config.optimization.splitChunks) {
        const splitChunks = config.optimization.splitChunks;
        if (splitChunks.cacheGroups) {
          // Add web3 cacheGroup to existing cacheGroups
          splitChunks.cacheGroups.web3 = {
            name: "web3",
            test: /[\\/]node_modules[\\/](wagmi|viem|@rainbow-me|@tanstack|@walletconnect|@reown)[\\/]/,
            priority: 30,
            reuseExistingChunk: true,
            enforce: true,
          };
        }
      }
    }

    // Reduce webpack verbosity and suppress module warnings
    config.stats = "errors-warnings";
    config.infrastructureLogging = {
      level: "error",
    };

    // Suppress specific module warnings
    config.ignoreWarnings = [
      { module: /@react-native-async-storage/ },
      { module: /pino-pretty/ },
      { message: /Can't resolve '@react-native-async-storage/ },
      { message: /Can't resolve 'pino-pretty'/ },
    ];

    return config;
  },

  // Suppress hydration warnings and remove console in production
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },

  // Optimize CSS
  optimizeFonts: true,

  // Production optimizations
  productionBrowserSourceMaps: false, // Disable source maps in production for smaller bundles
  poweredByHeader: false, // Remove X-Powered-By header for security

  // Security headers with enhanced CSP
  async headers() {
    // Get allowed origins from environment
    const allowedOrigins = process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
      : ['http://localhost:3000', 'https://fractionalstay.vercel.app']

    // Build CSP directive
    // In development, be more permissive for analytics SDKs
    const isDevelopment = process.env.NODE_ENV === 'development'
    const connectSrc = [
      "'self'",
      "https://*.arbitrum.io",
      "wss://*.arbitrum.io",
      "https://*.alchemy.com",
      "wss://*.alchemy.com",
      "https://*.walletconnect.com",
      "wss://*.walletconnect.com",
      "https://*.supabase.co",
      "wss://*.supabase.co",
      "https://vitals.vercel-insights.com",
      "https://*.vercel.com",
      "https://*.vercel-insights.com",
      "https://*.metamask.io",
      "https://*.metamask-sdk.io",
      "wss://*.metamask.io",
      "https://api.metamask.io",
      "https://*.infura.io",
      "wss://*.infura.io",
      "https://*.segment.io",
      "https://*.segment.com",
      "https://cdn.segment.com",
      "https://api.segment.io",
    ]
    
    // In development, allow more permissive connections for debugging
    if (isDevelopment) {
      connectSrc.push("https://*", "wss://*") // Allow all HTTPS/WSS in dev
    }
    
    const cspDirective = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://cdn.jsdelivr.net https://unpkg.com https://vitals.vercel-insights.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https: ipfs.io gateway.pinata.cloud cloudflare-ipfs.com dweb.link gateway.ipfs.io images.unsplash.com *.supabase.co",
      `connect-src ${connectSrc.join(' ')}`,
      "frame-src 'self' https://*.walletconnect.com https://*.metamask.io",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      ...(isDevelopment ? [] : ["upgrade-insecure-requests"]), // Only in production
    ].join('; ')

    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: cspDirective,
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: allowedOrigins[0] || "*",
          },
          {
            key: "Access-Control-Allow-Methods",
            value: "GET, POST, PUT, DELETE, OPTIONS",
          },
          {
            key: "Access-Control-Allow-Headers",
            value: "Content-Type, Authorization, X-Requested-With",
          },
          {
            key: "Access-Control-Allow-Credentials",
            value: "true",
          },
        ],
      },
    ];
  },
};

module.exports = withBundleAnalyzer(nextConfig);
