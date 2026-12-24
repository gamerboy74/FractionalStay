-- ============================================================================
-- PERFORMANCE OPTIMIZATION INDEXES
-- Additional indexes for frequently queried combinations
-- ============================================================================

-- User Portfolios: Composite index for user_wallet + token_id lookups
-- Used in: /api/users/[wallet]/portfolio
CREATE INDEX IF NOT EXISTS idx_user_portfolios_wallet_token 
  ON public.user_portfolios(user_wallet, token_id);

-- User Portfolios: Index for ordering by last_updated
-- Used in: Portfolio queries ordered by last_updated
CREATE INDEX IF NOT EXISTS idx_user_portfolios_last_updated 
  ON public.user_portfolios(last_updated DESC);

-- Properties: Composite index for status + property_type filtering
-- Used in: /api/properties/list?status=ACTIVE&property_type=APARTMENT
CREATE INDEX IF NOT EXISTS idx_properties_status_type 
  ON public.properties(status, property_type) 
  WHERE status = 'ACTIVE';

-- Properties: Composite index for seller_wallet + status
-- Used in: /api/properties/list?owner=0x...&status=ACTIVE
CREATE INDEX IF NOT EXISTS idx_properties_seller_status 
  ON public.properties(seller_wallet, status);

-- Properties: Index for ordering by created_at
-- Used in: Property listings ordered by created_at DESC
CREATE INDEX IF NOT EXISTS idx_properties_created_at_desc 
  ON public.properties(created_at DESC);

-- Marketplace Listings: Composite index for status + token_id
-- Used in: /api/marketplace/listings (filters by status, joins with properties by token_id)
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_status_token 
  ON public.marketplace_listings(status, token_id) 
  WHERE status = 'ACTIVE';

-- Marketplace Listings: Index for ordering by created_at
-- Used in: Marketplace listings ordered by created_at DESC
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_created_at_desc 
  ON public.marketplace_listings(created_at DESC);

-- KYC Documents: Composite index for status + submitted_at ordering
-- Used in: /api/admin/kyc/list (filters by status, orders by submitted_at)
CREATE INDEX IF NOT EXISTS idx_kyc_documents_status_submitted 
  ON public.kyc_documents(status, submitted_at DESC);

-- KYC Documents: Index for user_wallet lookups
-- Used in: KYC queries filtering by wallet address
CREATE INDEX IF NOT EXISTS idx_kyc_documents_user_wallet 
  ON public.kyc_documents(user_wallet) 
  WHERE user_wallet IS NOT NULL;

-- Transactions: Composite index for token_id + status + timestamp
-- Used in: Transaction history queries
CREATE INDEX IF NOT EXISTS idx_transactions_token_status_time 
  ON public.transactions(token_id, status, timestamp DESC);

-- Rent Deposits: Composite index for property_id + status
-- Used in: Rent deposit queries filtering by property and status
CREATE INDEX IF NOT EXISTS idx_rent_deposits_property_status 
  ON public.rent_deposits(property_id, status);

-- Rent Deposits: Index for ordering by created_at
CREATE INDEX IF NOT EXISTS idx_rent_deposits_created_at_desc 
  ON public.rent_deposits(created_at DESC);

-- ============================================================================
-- PARTIAL INDEXES for better performance on filtered queries
-- ============================================================================

-- Only index active properties (most common filter)
CREATE INDEX IF NOT EXISTS idx_properties_active 
  ON public.properties(token_id, name, location, price_per_share) 
  WHERE status = 'ACTIVE';

-- Only index active marketplace listings
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_active 
  ON public.marketplace_listings(id, token_id, price_per_share, created_at) 
  WHERE status = 'ACTIVE';

-- Only index pending KYC documents
CREATE INDEX IF NOT EXISTS idx_kyc_documents_pending 
  ON public.kyc_documents(id, user_wallet, submitted_at) 
  WHERE status = 'PENDING';

-- ============================================================================
-- ANALYZE tables to update statistics for query planner
-- ============================================================================

ANALYZE public.users;
ANALYZE public.properties;
ANALYZE public.user_portfolios;
ANALYZE public.marketplace_listings;
ANALYZE public.kyc_documents;
ANALYZE public.transactions;
ANALYZE public.rent_deposits;

