/**
 * Environment Variable Validator
 * Validates all required environment variables at startup
 * Uses zod for schema validation
 */

import { z } from "zod";

/**
 * Schema for required environment variables
 */
const envSchema = z.object({
  // Supabase configuration
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL")
    .refine((url) => !url.includes("your_project_url_here"), {
      message: "NEXT_PUBLIC_SUPABASE_URL must be configured",
    }),

  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required")
    .refine((key) => !key.includes("your_anon_key_here"), {
      message: "NEXT_PUBLIC_SUPABASE_ANON_KEY must be configured",
    }),

  // Optional Supabase service role key (for server-side operations)
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  // Pinata IPFS configuration (optional, only needed for IPFS uploads)
  NEXT_PUBLIC_PINATA_JWT: z.string().optional(),
  PINATA_JWT: z.string().optional(), // Also check non-prefixed version
  NEXT_PUBLIC_PINATA_GATEWAY: z.string().optional(),
  PINATA_GATEWAY: z.string().optional(),

  // Blockchain configuration (optional, have defaults)
  NEXT_PUBLIC_ARBITRUM_RPC_URL: z.string().url().optional(),
  NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: z.string().optional(),

  // Contract addresses (optional, may have defaults)
  NEXT_PUBLIC_PROPERTY_TOKEN_ADDRESS: z.string().optional(),
  NEXT_PUBLIC_REVENUE_SPLITTER_ADDRESS: z.string().optional(),
  NEXT_PUBLIC_MARKETPLACE_ADDRESS: z.string().optional(),
  NEXT_PUBLIC_GOVERNANCE_ADDRESS: z.string().optional(),
  NEXT_PUBLIC_USDC_ADDRESS: z.string().optional(),
  NEXT_PUBLIC_USER_REGISTRY_ADDRESS: z.string().optional(),
  NEXT_PUBLIC_ZK_REGISTRY_ADDRESS: z.string().optional(),
  NEXT_PUBLIC_IDENTITY_SBT_ADDRESS: z.string().optional(),

  // Relayer configuration (optional, server-side only)
  RELAYER_PRIVATE_KEY: z.string().optional(),

  // Node environment
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
});

/**
 * Validated environment variables
 * This will throw an error at module load time if validation fails
 */
function validateEnv() {
  try {
    return envSchema.parse({
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      NEXT_PUBLIC_PINATA_JWT: process.env.NEXT_PUBLIC_PINATA_JWT,
      PINATA_JWT: process.env.PINATA_JWT,
      NEXT_PUBLIC_PINATA_GATEWAY: process.env.NEXT_PUBLIC_PINATA_GATEWAY,
      PINATA_GATEWAY: process.env.PINATA_GATEWAY,
      NEXT_PUBLIC_ARBITRUM_RPC_URL: process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL,
      NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID:
        process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID,
      NEXT_PUBLIC_PROPERTY_TOKEN_ADDRESS:
        process.env.NEXT_PUBLIC_PROPERTY_TOKEN_ADDRESS,
      NEXT_PUBLIC_REVENUE_SPLITTER_ADDRESS:
        process.env.NEXT_PUBLIC_REVENUE_SPLITTER_ADDRESS,
      NEXT_PUBLIC_MARKETPLACE_ADDRESS:
        process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS,
      NEXT_PUBLIC_GOVERNANCE_ADDRESS:
        process.env.NEXT_PUBLIC_GOVERNANCE_ADDRESS,
      NEXT_PUBLIC_USDC_ADDRESS: process.env.NEXT_PUBLIC_USDC_ADDRESS,
      NEXT_PUBLIC_USER_REGISTRY_ADDRESS:
        process.env.NEXT_PUBLIC_USER_REGISTRY_ADDRESS,
      NEXT_PUBLIC_ZK_REGISTRY_ADDRESS:
        process.env.NEXT_PUBLIC_ZK_REGISTRY_ADDRESS,
      NEXT_PUBLIC_IDENTITY_SBT_ADDRESS:
        process.env.NEXT_PUBLIC_IDENTITY_SBT_ADDRESS,
      RELAYER_PRIVATE_KEY: process.env.RELAYER_PRIVATE_KEY,
      NODE_ENV: process.env.NODE_ENV,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.issues.map((err: z.ZodIssue) => {
        const path = err.path.join(".");
        return `  - ${path}: ${err.message}`;
      });

      const errorMessage = `
❌ Environment Variable Validation Failed

Missing or invalid environment variables:
${missingVars.join("\n")}

Please check your .env.local file and ensure all required variables are set.
      `.trim();

      console.error(errorMessage);
      throw new Error(errorMessage);
    }
    throw error;
  }
}

/**
 * Validated environment configuration
 * Access this instead of process.env directly
 */
export const env = validateEnv();

/**
 * Check if Supabase is configured
 */
export function isSupabaseConfigured(): boolean {
  return (
    !!env.NEXT_PUBLIC_SUPABASE_URL &&
    !!env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    !env.NEXT_PUBLIC_SUPABASE_URL.includes("your_project_url_here") &&
    !env.NEXT_PUBLIC_SUPABASE_ANON_KEY.includes("your_anon_key_here")
  );
}

/**
 * Check if Pinata is configured (for IPFS uploads)
 */
export function isPinataConfigured(): boolean {
  const jwt = env.NEXT_PUBLIC_PINATA_JWT || env.PINATA_JWT;
  const gateway = env.NEXT_PUBLIC_PINATA_GATEWAY || env.PINATA_GATEWAY;
  return !!jwt && !!gateway;
}

/**
 * Get environment-specific configuration
 */
export const config = {
  isDevelopment: env.NODE_ENV === "development",
  isProduction: env.NODE_ENV === "production",
  isTest: env.NODE_ENV === "test",
  supabase: {
    url: env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    serviceRoleKey:
      env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    isConfigured: isSupabaseConfigured(),
  },
  pinata: {
    jwt: env.NEXT_PUBLIC_PINATA_JWT || env.PINATA_JWT,
    gateway:
      env.NEXT_PUBLIC_PINATA_GATEWAY ||
      env.PINATA_GATEWAY ||
      "gateway.pinata.cloud",
    isConfigured: isPinataConfigured(),
  },
} as const;
