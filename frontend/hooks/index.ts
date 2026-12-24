/**
 * Hooks Barrel Export
 * Centralized exports for custom hooks
 */

// API Hooks
export * from './api/useAdminAnalytics'
export * from './api/useAdminKYC'
export * from './api/useAdminProperties'
export * from './api/useAdminStats'
export * from './api/useAdminUsers'
export * from './api/useExplorer'
export * from './api/useMarketplaceListings'
export * from './api/useMarketplaceMutations'
export * from './api/usePortfolio'
export * from './api/usePortfolioStats'
export * from './api/useProperties'
export * from './api/useProperty'
export * from './api/useSellerProperties'
export * from './api/useUpdatePropertyStatus'
export * from './api/useUserInfo'
export * from './api/useWardBoyProperties'

// Contract Hooks
export * from './contracts/useBatchClaimable'
export * from './contracts/useBatchTotalClaimed'
export * from './contracts/usePropertyBlockchainData'

// Utility Hooks - useProperty exports useProperties (batch fetch), which conflicts with api/useProperties
// Export useProperty and usePropertyData explicitly, but not useProperties to avoid conflict
export { useProperty, useProperty as usePropertyData } from './useProperty'
// Note: useProperties from ./useProperty (batch fetch) is not exported here to avoid conflict with api/useProperties
export * from './useScrollAnimation'
export * from './useUserRole'
export * from './useWalletAuth'
// useWardBoy exports useWardBoyProperties which conflicts with api/useWardBoyProperties
// Export other exports explicitly, but skip useWardBoyProperties
export { useIsWardBoy } from './useWardBoy'


