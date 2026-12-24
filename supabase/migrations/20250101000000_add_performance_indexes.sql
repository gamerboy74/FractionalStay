-- Performance Indexes for FractionalStay Database
-- These indexes optimize frequently queried columns and composite filters

-- Users table indexes
CREATE INDEX IF NOT EXISTS idx_users_wallet_address ON users(wallet_address);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_users_kyc_status ON users(kyc_status);

-- Properties table indexes
CREATE INDEX IF NOT EXISTS idx_properties_token_id ON properties(token_id);
CREATE INDEX IF NOT EXISTS idx_properties_status ON properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_seller_wallet ON properties(seller_wallet);
CREATE INDEX IF NOT EXISTS idx_properties_created_at ON properties(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_properties_status_created_at ON properties(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_properties_seller_status ON properties(seller_wallet, status);

-- KYC Documents table indexes
CREATE INDEX IF NOT EXISTS idx_kyc_user_wallet ON kyc_documents(user_wallet);
CREATE INDEX IF NOT EXISTS idx_kyc_wallet_address ON kyc_documents(wallet_address);
CREATE INDEX IF NOT EXISTS idx_kyc_status ON kyc_documents(status);
CREATE INDEX IF NOT EXISTS idx_kyc_submitted_at ON kyc_documents(submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_kyc_reviewed_at ON kyc_documents(reviewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_kyc_status_submitted_at ON kyc_documents(status, submitted_at DESC);

-- User Portfolios table indexes
CREATE INDEX IF NOT EXISTS idx_portfolios_user_wallet ON user_portfolios(user_wallet);
CREATE INDEX IF NOT EXISTS idx_portfolios_token_id ON user_portfolios(token_id);
CREATE INDEX IF NOT EXISTS idx_portfolios_user_token ON user_portfolios(user_wallet, token_id);
CREATE INDEX IF NOT EXISTS idx_portfolios_token_shares ON user_portfolios(token_id, shares_owned) WHERE shares_owned > 0;

-- Marketplace Listings table indexes
CREATE INDEX IF NOT EXISTS idx_listings_token_id ON marketplace_listings(token_id);
CREATE INDEX IF NOT EXISTS idx_listings_seller_wallet ON marketplace_listings(seller_wallet);
CREATE INDEX IF NOT EXISTS idx_listings_status ON marketplace_listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_created_at ON marketplace_listings(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_status_created_at ON marketplace_listings(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_token_status ON marketplace_listings(token_id, status) WHERE status = 'ACTIVE';

-- Transactions table indexes
CREATE INDEX IF NOT EXISTS idx_transactions_user_wallet ON transactions(user_wallet);
CREATE INDEX IF NOT EXISTS idx_transactions_token_id ON transactions(token_id);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_timestamp ON transactions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_type_timestamp ON transactions(type, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_status_timestamp ON transactions(status, timestamp DESC) WHERE status = 'SUCCESS';

-- Blockchain Events table indexes
CREATE INDEX IF NOT EXISTS idx_events_contract_address ON blockchain_events(contract_address);
CREATE INDEX IF NOT EXISTS idx_events_event_name ON blockchain_events(event_name);
CREATE INDEX IF NOT EXISTS idx_events_processed_at ON blockchain_events(processed_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_contract_event ON blockchain_events(contract_address, event_name);
CREATE INDEX IF NOT EXISTS idx_events_event_processed_at ON blockchain_events(event_name, processed_at DESC);

-- Comments on indexes for documentation
COMMENT ON INDEX idx_properties_status_created_at IS 'Optimizes property listing queries filtered by status and sorted by date';
COMMENT ON INDEX idx_portfolios_user_token IS 'Optimizes portfolio lookups for specific user and property';
COMMENT ON INDEX idx_listings_status_created_at IS 'Optimizes active marketplace listings queries';
COMMENT ON INDEX idx_transactions_type_timestamp IS 'Optimizes analytics queries for transaction volume by type';


