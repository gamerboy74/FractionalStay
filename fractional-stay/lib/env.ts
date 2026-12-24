/**
 * FractionalStay Environment Variable Validation & Type-Safe Access
 * 
 * Protects runtime against missing or misconfigured credentials.
 * Provides sensible development mock defaults when running offline.
 */

export interface ClientEnv {
  NEXT_PUBLIC_APP_URL: string;
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY: string;
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: string;
  NEXT_PUBLIC_MAPBOX_TOKEN?: string;
  IS_PRODUCTION: boolean;
  IS_DEVELOPMENT: boolean;
}

export interface ServerEnv extends ClientEnv {
  SUPABASE_SERVICE_ROLE_KEY?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  QR_HMAC_SECRET?: string;
  RESEND_API_KEY?: string;
}

function getEnvVar(key: string, fallback = ""): string {
  return process.env[key] ?? fallback;
}

const isProduction = process.env.NODE_ENV === "production";
const isDevelopment = process.env.NODE_ENV === "development" || !process.env.NODE_ENV;

/**
 * Public Client-Safe Environment Variables
 */
export const clientEnv: ClientEnv = {
  NEXT_PUBLIC_APP_URL:
    getEnvVar("NEXT_PUBLIC_APP_URL") ||
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: getEnvVar("NEXT_PUBLIC_SUPABASE_URL", "https://mock.supabase.co"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: getEnvVar("NEXT_PUBLIC_SUPABASE_ANON_KEY", "mock-anon-key"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: getEnvVar(
    "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
    "pk_test_mock_key"
  ),
  NEXT_PUBLIC_MAPBOX_TOKEN: getEnvVar("NEXT_PUBLIC_MAPBOX_TOKEN") || undefined,
  IS_PRODUCTION: isProduction,
  IS_DEVELOPMENT: isDevelopment,
};

/**
 * Server-Only Environment Variables
 */
export const serverEnv: ServerEnv = {
  ...clientEnv,
  SUPABASE_SERVICE_ROLE_KEY: getEnvVar("SUPABASE_SERVICE_ROLE_KEY"),
  STRIPE_SECRET_KEY: getEnvVar("STRIPE_SECRET_KEY"),
  STRIPE_WEBHOOK_SECRET: getEnvVar("STRIPE_WEBHOOK_SECRET"),
  QR_HMAC_SECRET: getEnvVar("QR_HMAC_SECRET", "super-secret-fractionalstay-qr-key"),
  RESEND_API_KEY: getEnvVar("RESEND_API_KEY"),
};

/**
 * Environment Diagnostic Validator
 */
export function validateEnvironment(): { isValid: boolean; missingVars: string[] } {
  const missing: string[] = [];

  if (isProduction) {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL");
    if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    if (!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
      missing.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY");
  }

  return {
    isValid: missing.length === 0,
    missingVars: missing,
  };
}
