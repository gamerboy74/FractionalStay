/**
 * Shared Type Definitions
 * Centralized type definitions for better type safety and reusability
 */

// User & Authentication Types
export type UserRole = 'NONE' | 'CLIENT' | 'SELLER' | 'ADMIN'
export type KYCStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED'

export interface User {
  wallet_address: string
  name: string | null
  email: string | null
  role: UserRole
  kyc_status: KYCStatus
  created_at: string
  updated_at: string
}

// Property Types
export interface Property {
  id: string
  token_id: number
  seller_wallet: string
  name: string
  location: string
  address?: string
  city?: string
  state?: string
  zipcode?: string
  description: string
  property_type: string
  total_shares: number
  price_per_share: string | number
  images: string[]
  amenities?: string[]
  metadata_uri?: string
  status: 'ACTIVE' | 'INACTIVE' | 'SOLD' | 'PENDING'
  created_at: string
  updated_at: string
  metadata?: Record<string, any>
  // Computed fields
  investor_count?: number
  shares_sold?: number
  minted_shares?: number
  marketplace_listings_count?: number
}

export interface PropertyMetadata {
  name: string
  description: string
  image: string
  attributes?: Array<{
    trait_type: string
    value: string | number
  }>
}

// Portfolio Types
export interface PortfolioItem {
  token_id: number
  shares: number
  total_invested: string
  current_value: string
  property: {
    name: string
    location?: string
    property_type?: string
    total_shares?: number
    price_per_share?: string | number
    images?: string[]
    status?: string
  }
}

export interface PortfolioData {
  portfolio: PortfolioItem[]
  summary: {
    total_properties: number
    total_invested: string
    current_value: string
    profit_loss: string
    profit_loss_percentage: string
  }
}

// Marketplace Types
export interface MarketplaceListing {
  id: number
  listingId: number
  sellerWallet: string
  tokenId: number
  propertyName: string
  sharesAmount: number
  pricePerShare: number
  totalPrice: number
  status: 'ACTIVE' | 'CANCELLED' | 'SOLD' | 'PENDING'
  createdAt: string
  property?: {
    name: string
    location: string
    images: string[]
    propertyType: string
  }
}

// Transaction Types
export interface Transaction {
  id: string
  user_wallet: string
  token_id: number | null
  type: 'PURCHASE' | 'SALE' | 'RENT_DEPOSIT' | 'REWARD_CLAIM' | 'LISTING_CREATE' | 'LISTING_CANCEL'
  price: string
  status: 'PENDING' | 'SUCCESS' | 'FAILED'
  transaction_hash: string | null
  timestamp: string
  created_at: string
}

// KYC Types
export interface KYCDocument {
  id: string
  user_wallet: string
  wallet_address: string
  full_name: string | null
  status: KYCStatus
  document_hash: string | null
  submitted_at: string
  reviewed_at: string | null
  reviewed_by: string | null
  rejection_reason: string | null
  sbt_token_id: number | null
  sbt_mint_tx_hash: string | null
  display_name?: string
  user_name?: string | null
  user_email?: string | null
}

// Admin Types
export interface AdminStats {
  totalUsers: number
  totalProperties: number
  pendingKYC: number
  approvedKYC: number
  activeListings: number
  totalInvestment: string
}

export interface RecentActivity {
  type: string
  description: string
  timestamp: string
  user?: string
  property?: string
  amount?: string
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  limit: number
  offset: number
  hasMore: boolean
}

// Form Types
export interface BuySharesFormData {
  tokenId: number
  amount: number
  totalPrice: number
}

export interface CreateListingFormData {
  tokenId: number
  amount: number
  pricePerShare: number
}

export interface CreatePropertyFormData {
  name: string
  location: string
  description: string
  property_type: string
  total_shares: number
  price_per_share: number
  images: File[]
  amenities?: string[]
}

// Blockchain Types
export interface BlockchainData {
  totalSupply: bigint | null
  userBalance: bigint | null
  isLoading: boolean
  error: Error | null
}

export interface ClaimableReward {
  tokenId: number
  amount: bigint
  propertyName?: string
}

// Error Types
export interface ApiError {
  message: string
  code?: string
  statusCode?: number
  details?: Record<string, any>
}

// Utility Types
export type Optional<T, K extends keyof T> = Pick<Partial<T>, K> & Omit<T, K>
export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>

// Component Props Types
export interface BaseComponentProps {
  className?: string
  children?: React.ReactNode
}

export interface LoadingState {
  isLoading: boolean
  error: Error | null
}

export interface AsyncState<T> extends LoadingState {
  data: T | null
}


