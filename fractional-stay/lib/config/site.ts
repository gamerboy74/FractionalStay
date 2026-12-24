/**
 * FractionalStay Global Site & Platform Configuration
 * 
 * Centralized metadata, navigation hierarchies, OpenGraph schemas,
 * and feature flag toggles.
 */

export interface NavItem {
  label: string;
  href: string;
  badge?: string;
  external?: boolean;
}

export interface SiteConfig {
  name: string;
  shortName: string;
  description: string;
  url: string;
  ogImage: string;
  creator: string;
  supportEmail: string;
  supportPhone: string;
  links: {
    twitter: string;
    github: string;
    linkedin: string;
    instagram: string;
  };
  navigation: {
    main: NavItem[];
    user: NavItem[];
    host: NavItem[];
    footer: {
      explore: NavItem[];
      hosting: NavItem[];
      support: NavItem[];
      legal: NavItem[];
    };
  };
  featureFlags: {
    enableStripeCheckout: boolean;
    enableQrAccessControl: boolean;
    enableReviews: boolean;
    enableSplitMapSearch: boolean;
    enableInstantBooking: boolean;
    enableHourlyAddons: boolean;
  };
}

export const SITE_CONFIG: SiteConfig = {
  name: "FractionalStay · Hourly Luxury & Day-Use Hotels",
  shortName: "FractionalStay",
  description:
    "Book luxury hotel suites and quiet workspace pods for 1 to 12 hours. Zero overnight lock-in. Instant digital QR keycard access.",
  url: process.env.NEXT_PUBLIC_APP_URL || "https://fractionalstay.com",
  ogImage: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
  creator: "FractionalStay Inc.",
  supportEmail: "concierge@fractionalstay.com",
  supportPhone: "+91 800-STAY-NOW",
  links: {
    twitter: "https://twitter.com/fractionalstay",
    github: "https://github.com/fractionalstay",
    linkedin: "https://linkedin.com/company/fractionalstay",
    instagram: "https://instagram.com/fractionalstay",
  },
  navigation: {
    main: [
      { label: "Explore Stays", href: "/search" },
      { label: "How It Works", href: "/#how-it-works" },
      { label: "Transit & Work", href: "/search?category=boutique" },
      { label: "List Property", href: "/register?role=hotel_owner", badge: "For Hosts" },
    ],
    user: [
      { label: "My Bookings", href: "/account/bookings" },
      { label: "Profile & KYC", href: "/account/profile" },
    ],
    host: [
      { label: "Host Dashboard", href: "/hotel/dashboard" },
      { label: "Live Room Grid", href: "/hotel/rooms" },
      { label: "Bookings Feed", href: "/hotel/bookings" },
    ],
    footer: {
      explore: [
        { label: "Mumbai Hourly Stays", href: "/search?city=Mumbai" },
        { label: "Bengaluru Tech Hubs", href: "/search?city=Bengaluru" },
        { label: "Delhi Aerocity Layover", href: "/search?city=Delhi" },
        { label: "Hyderabad Hitech City", href: "/search?city=Hyderabad" },
      ],
      hosting: [
        { label: "Become a Host", href: "/register?role=hotel_owner" },
        { label: "Daytime Revenue Calculator", href: "/#host-calculator" },
        { label: "Host Standards & Policies", href: "/standards" },
      ],
      support: [
        { label: "Help Center & FAQ", href: "/help" },
        { label: "Contact Concierge", href: "/support" },
        { label: "Cancellation Terms", href: "/terms#cancellation" },
      ],
      legal: [
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Terms of Service", href: "/terms" },
        { label: "Guest Safety & Verification", href: "/safety" },
      ],
    },
  },
  featureFlags: {
    enableStripeCheckout: true,
    enableQrAccessControl: true,
    enableReviews: true,
    enableSplitMapSearch: true,
    enableInstantBooking: true,
    enableHourlyAddons: true,
  },
};
