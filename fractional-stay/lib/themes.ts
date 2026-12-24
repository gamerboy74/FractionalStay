/**
 * FractionalStay Enterprise Theme & Design Token Architecture
 * 
 * Defines multi-theme tokens, glassmorphism presets, color scales,
 * typography hierarchies, and component styling contracts.
 */

export type ThemeMode = "light" | "dark" | "system";

export interface ColorTokens {
  brand: {
    mint: string;
    mintHover: string;
    mintDark: string;
    mintLight: string;
    mintDim: string;
    mintGlow: string;
    mintGlowLg: string;
  };
  bg: {
    base: string;
    surface: string;
    surfaceHover: string;
    surfaceSolid: string;
    surfaceMuted: string;
    overlay: string;
  };
  text: {
    primary: string;
    secondary: string;
    muted: string;
    disabled: string;
    inverse: string;
  };
  border: {
    glass: string;
    glassHover: string;
    accent: string;
    subtle: string;
  };
  shadow: {
    glassSm: string;
    glassMd: string;
    glassLg: string;
    mintGlow: string;
    mintGlowLg: string;
  };
}

export interface ThemeConfig {
  id: ThemeMode;
  name: string;
  description: string;
  colors: ColorTokens;
}

/**
 * FractionalStay Signature Color Palette Constants
 * Single source of truth for JS/TS components (charts, QR codes, toasts, theme tokens).
 * Mirrors the CSS custom properties in app/globals.css (@theme).
 */
export const FRACTIONAL_PALETTE = {
  brand: {
    primary: "#E83663",       // Luminous Hibiscus Coral-Rose
    hover: "#C8234D",         // Deep Hibiscus Berry
    deep: "#9F163B",          // Velvet Garnet
    soft: "#FDF2F5",          // Soft Rose Silk Tint
    accent: "#D4A359",        // Brushed Champagne Gold
    accentSoft: "#FBF7EE",    // Warm Champagne Mist
  },
  ink: {
    primary: "#18181B",       // Crisp Onyx
    hover: "#27272A",         // Graphite Charcoal
    secondary: "#3F3F46",     // Warm Iron
    muted: "#6B6B73",         // Muted Pewter
    subtle: "#A1A1AA",        // Silver Mist
    inverse: "#FFFFFF",
  },
  surface: {
    canvas: "#FFFFFF",        // Crisp Card Canvas
    soft: "#FAF8F9",          // Soft Warm Pearl Backdrop
    muted: "#F3EFF1",         // Muted Silk Pill / Hover Surface
  },
  border: {
    default: "#E6DFE2",       // Warm Silk Divider
    subtle: "#F0ECEE",        // Hairline Divider
    strong: "#CBBFC4",        // Hover Stone Border
  },
  status: {
    success: "#15803D",       // Botanical Emerald
    warning: "#D97706",       // Warm Amber
    danger: "#B91C1C",        // Deep Crimson
  },
} as const;

/**
 * 1. Default Hibiscus Rose & Champagne Theme (Primary Platform Standard)
 * Pure white cards, warm pearl backdrops, crisp onyx ink, and vibrant hibiscus-coral accents
 */
export const LIGHT_THEME: ThemeConfig = {
  id: "light",
  name: "Hibiscus Rose & Champagne",
  description: "Vibrant FractionalStay boutique hospitality palette with pure white cards, crisp onyx ink, brushed champagne, and luminous hibiscus rose",
  colors: {
    brand: {
      mint: FRACTIONAL_PALETTE.brand.primary,
      mintHover: FRACTIONAL_PALETTE.brand.hover,
      mintDark: FRACTIONAL_PALETTE.brand.deep,
      mintLight: FRACTIONAL_PALETTE.brand.soft,
      mintDim: "rgba(232, 54, 99, 0.09)",
      mintGlow: "rgba(232, 54, 99, 0.24)",
      mintGlowLg: "rgba(200, 35, 77, 0.34)",
    },
    bg: {
      base: FRACTIONAL_PALETTE.surface.canvas,
      surface: "rgba(255, 255, 255, 0.96)",
      surfaceHover: FRACTIONAL_PALETTE.surface.soft,
      surfaceSolid: FRACTIONAL_PALETTE.surface.canvas,
      surfaceMuted: FRACTIONAL_PALETTE.surface.muted,
      overlay: "rgba(250, 248, 249, 0.94)",
    },
    text: {
      primary: FRACTIONAL_PALETTE.ink.primary,
      secondary: FRACTIONAL_PALETTE.ink.secondary,
      muted: FRACTIONAL_PALETTE.ink.muted,
      disabled: FRACTIONAL_PALETTE.ink.subtle,
      inverse: FRACTIONAL_PALETTE.ink.inverse,
    },
    border: {
      glass: FRACTIONAL_PALETTE.border.default,
      glassHover: FRACTIONAL_PALETTE.border.strong,
      accent: FRACTIONAL_PALETTE.brand.primary,
      subtle: FRACTIONAL_PALETTE.border.subtle,
    },
    shadow: {
      glassSm: "0 2px 8px rgba(24, 24, 27, 0.04)",
      glassMd: "0 6px 20px rgba(24, 24, 27, 0.06), 0 1px 3px rgba(24, 24, 27, 0.02)",
      glassLg: "0 16px 40px rgba(24, 24, 27, 0.1), 0 2px 6px rgba(24, 24, 27, 0.03)",
      mintGlow: "0 4px 16px rgba(232, 54, 99, 0.26)",
      mintGlowLg: "0 8px 28px rgba(200, 35, 77, 0.34)",
    },
  },
};

/**
 * 2. Executive Velvet Night Theme (Optional Night Mode)
 */
export const DARK_THEME: ThemeConfig = {
  id: "dark",
  name: "Velvet Onyx & Hibiscus",
  description: "Deep onyx backdrop with warm pearl typography and vibrant hibiscus rose accents",
  colors: {
    brand: {
      mint: FRACTIONAL_PALETTE.brand.primary,
      mintHover: "#F45B82",
      mintDark: FRACTIONAL_PALETTE.brand.hover,
      mintLight: "#2D121B",
      mintDim: "rgba(232, 54, 99, 0.16)",
      mintGlow: "rgba(232, 54, 99, 0.28)",
      mintGlowLg: "rgba(232, 54, 99, 0.42)",
    },
    bg: {
      base: "#111114",
      surface: "rgba(24, 24, 27, 0.9)",
      surfaceHover: "rgba(39, 39, 42, 0.95)",
      surfaceSolid: FRACTIONAL_PALETTE.ink.primary,
      surfaceMuted: FRACTIONAL_PALETTE.ink.hover,
      overlay: "rgba(17, 17, 20, 0.9)",
    },
    text: {
      primary: FRACTIONAL_PALETTE.surface.soft,
      secondary: FRACTIONAL_PALETTE.border.default,
      muted: FRACTIONAL_PALETTE.ink.subtle,
      disabled: FRACTIONAL_PALETTE.ink.muted,
      inverse: FRACTIONAL_PALETTE.ink.primary,
    },
    border: {
      glass: "rgba(255, 255, 255, 0.12)",
      glassHover: "rgba(255, 255, 255, 0.28)",
      accent: FRACTIONAL_PALETTE.brand.primary,
      subtle: "rgba(255, 255, 255, 0.06)",
    },
    shadow: {
      glassSm: "0 4px 14px rgba(0, 0, 0, 0.3)",
      glassMd: "0 10px 30px rgba(0, 0, 0, 0.4)",
      glassLg: "0 20px 48px rgba(0, 0, 0, 0.6)",
      mintGlow: "0 4px 16px rgba(232, 54, 99, 0.28)",
      mintGlowLg: "0 8px 28px rgba(232, 54, 99, 0.4)",
    },
  },
};

/**
 * Registry of available themes
 */
export const THEMES: Record<"light" | "dark", ThemeConfig> = {
  light: LIGHT_THEME,
  dark: DARK_THEME,
};

/**
 * Senior Developer Pre-composed Component Classes
 * Uses semantic role-based fs-* Tailwind @theme tokens defined in app/globals.css
 */
export const THEME_CLASSES = {
  // Glass Surfaces
  glassCard:
    "glass border border-fs-border bg-fs-canvas/95 backdrop-blur-md shadow-[0_4px_20px_rgba(24,24,27,0.04)]",
  glassCardHover:
    "hover:border-fs-border-strong hover:shadow-[0_12px_36px_rgba(24,24,27,0.08)] hover:-translate-y-0.5 transition-all duration-300",
  glassPill:
    "glass-sm border border-fs-border bg-fs-canvas/90 backdrop-blur-sm shadow-[0_2px_8px_rgba(24,24,27,0.02)]",
  glassModal:
    "bg-fs-canvas backdrop-blur-2xl border border-fs-border shadow-[0_25px_60px_rgba(24,24,27,0.18)] rounded-3xl",

  // Buttons: FractionalStay Hibiscus Gradient & Crisp Secondary
  buttonPrimary:
    "inline-flex items-center justify-center gap-2 bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white font-extrabold px-6 py-3 rounded-full shadow-[0_4px_16px_rgba(232,54,99,0.28)] transition-all active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
  buttonSecondary:
    "inline-flex items-center justify-center gap-2 bg-fs-canvas hover:bg-fs-surface text-fs-ink border border-fs-border font-bold px-6 py-3 rounded-full shadow-sm hover:border-fs-ink transition-all active:scale-95 cursor-pointer",
  buttonGhost:
    "inline-flex items-center justify-center gap-2 bg-transparent hover:bg-fs-surface-muted text-fs-ink-secondary hover:text-fs-ink font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer",

  // Inputs
  glassInput:
    "w-full bg-fs-canvas border border-fs-border rounded-xl text-fs-ink placeholder:text-fs-muted px-4 py-3 outline-none focus:bg-fs-canvas focus:border-fs-ink focus:ring-2 focus:ring-fs-ink/10 transition-all",

  // Badges: FractionalStay Primary & Clean Neutrals
  badgeMint:
    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-fs-primary text-white shadow-sm",
  badgeGuestFavorite:
    "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-fs-canvas text-fs-ink border border-fs-border shadow-sm",
  badgeCategoryActive:
    "bg-fs-ink text-white border-fs-ink shadow-sm",
  badgeCategoryInactive:
    "border-fs-border bg-fs-canvas text-fs-muted hover:text-fs-ink hover:border-fs-ink",
} as const;

/**
 * Global Platform Theme Singleton
 */
export const THEME = {
  ...LIGHT_THEME,
  classes: THEME_CLASSES,
} as const;

export type ThemeTokens = typeof THEME;

/**
 * Helper to get theme tokens by mode
 */
export function getTheme(mode: ThemeMode = "light"): ThemeConfig {
  if (mode === "dark") return DARK_THEME;
  return LIGHT_THEME;
}
