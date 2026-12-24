/**
 * Sync All Listings from Contract to Database
 * 
 * This script fetches all active listings from the blockchain contract
 * and ensures they exist in the database. Useful for recovering listings
 * that were created on-chain but failed to sync to the database.
 * 
 * Usage:
 *   npm run sync-listings
 *   or
 *   tsx scripts/sync-all-listings-from-contract.ts
 */

import { createClient } from '@supabase/supabase-js'
import { createPublicClient, http, getAddress } from 'viem'
import { arbitrumSepolia } from 'viem/chains'
import * as dotenv from 'dotenv'
import * as path from 'path'

// Load environment variables
// Use process.cwd() to get the project root, then navigate to frontend/.env.local
dotenv.config({ path: path.resolve(process.cwd(), 'frontend/.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials')
  console.error('   Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

// Get marketplace address from env or use default
const MARKETPLACE_ADDRESS = process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS
if (!MARKETPLACE_ADDRESS) {
  console.error('❌ Missing NEXT_PUBLIC_MARKETPLACE_ADDRESS in environment')
  process.exit(1)
}

// Marketplace ABI - minimal for what we need
const MARKETPLACE_ABI = [
  {
    name: 'getListing',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'listingId', type: 'uint256' }],
    outputs: [
      {
        type: 'tuple',
        components: [
          { name: 'seller', type: 'address' },
          { name: 'tokenId', type: 'uint256' },
          { name: 'amount', type: 'uint256' },
          { name: 'pricePerShare', type: 'uint256' },
          { name: 'active', type: 'bool' },
        ],
      },
    ],
  },
  {
    name: 'listingCount',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const

const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(),
})

interface SyncStats {
  total: number
  active: number
  synced: number
  created: number
  updated: number
  skipped: number
  errors: number
  errorDetails: Array<{ listingId: number; error: string }>
}

/**
 * Sync a single listing from blockchain to database
 */
async function syncListing(
  listingId: number,
  stats: SyncStats
): Promise<boolean> {
  try {
    // Get listing from blockchain
    const listing = await publicClient.readContract({
      address: MARKETPLACE_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      functionName: 'getListing',
      args: [BigInt(listingId)],
    }) as {
      seller: `0x${string}`
      tokenId: bigint
      amount: bigint
      pricePerShare: bigint
      active: boolean
    }

    // Only sync active listings
    if (!listing.active) {
      stats.skipped++
      return false
    }

    stats.active++

    // Get property info from database
    const { data: property, error: propertyError } = await supabase
      .from('properties')
      .select('name, location, images, property_type')
      .eq('token_id', Number(listing.tokenId))
      .single()

    if (propertyError && propertyError.code !== 'PGRST116') {
      // PGRST116 is "not found" - that's okay, we'll use a default name
      console.warn(`⚠️  Warning fetching property for token ${listing.tokenId}:`, propertyError.message)
    }

    const propertyName = property?.name || `Property #${listing.tokenId}`
    const pricePerShareUsdc = Number(listing.pricePerShare) / 1e6
    const totalPrice = pricePerShareUsdc * Number(listing.amount)

    // Check if listing already exists in database
    const { data: existingListing, error: checkError } = await supabase
      .from('marketplace_listings')
      .select('*')
      .eq('listing_id', listingId)
      .single()

    if (checkError && checkError.code !== 'PGRST116') {
      // PGRST116 is "not found" which is expected for new listings
      throw new Error(`Database check error: ${checkError.message}`)
    }

    const listingData = {
      listing_id: listingId,
      seller_wallet: getAddress(listing.seller).toLowerCase(),
      token_id: Number(listing.tokenId),
      property_name: propertyName,
      shares_amount: Number(listing.amount),
      price_per_share: pricePerShareUsdc.toString(),
      total_price: totalPrice.toString(),
      status: 'ACTIVE',
    }

    if (existingListing) {
      // Update existing listing
      const { error: updateError } = await supabase
        .from('marketplace_listings')
        .update(listingData)
        .eq('listing_id', listingId)

      if (updateError) {
        throw new Error(`Update failed: ${updateError.message}`)
      }

      stats.updated++
      return true
    } else {
      // Create new listing
      const { error: createError } = await supabase
        .from('marketplace_listings')
        .insert(listingData)

      if (createError) {
        throw new Error(`Insert failed: ${createError.message}`)
      }

      stats.created++
      return true
    }
  } catch (error: any) {
    stats.errors++
    const errorMessage = error.message || String(error)
    stats.errorDetails.push({ listingId, error: errorMessage })
    
    // Check if it's a "listing doesn't exist" error
    if (errorMessage.includes('execution reverted') || errorMessage.includes('not found')) {
      console.log(`   ⚠️  Listing ${listingId} doesn't exist on-chain (may have been cancelled)`)
      stats.skipped++
      return false
    }
    
    console.error(`   ❌ Error syncing listing ${listingId}:`, errorMessage)
    return false
  }
}

/**
 * Main sync function
 */
async function syncAllListings() {
  console.log('\n' + '='.repeat(70))
  console.log('🔄 Syncing All Listings from Contract to Database')
  console.log('='.repeat(70))
  console.log(`📡 Contract: ${MARKETPLACE_ADDRESS}`)
  console.log(`🌐 Network: ${arbitrumSepolia.name}`)
  console.log(`📊 Database: ${supabaseUrl}\n`)

  const stats: SyncStats = {
    total: 0,
    active: 0,
    synced: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    errors: 0,
    errorDetails: [],
  }

  try {
    // Get total listing count from contract
    console.log('🔍 Fetching listing count from contract...')
    const listingCount = await publicClient.readContract({
      address: MARKETPLACE_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      functionName: 'listingCount',
    })

    stats.total = Number(listingCount)
    console.log(`📊 Found ${stats.total} total listings on-chain\n`)

    if (stats.total === 0) {
      console.log('⚠️  No listings found on-chain. Nothing to sync.')
      return
    }

    // Sync each listing
    console.log('🔄 Starting sync process...\n')
    for (let i = 1; i <= stats.total; i++) {
      const progress = `[${i}/${stats.total}]`
      process.stdout.write(`${progress} Syncing listing ${i}... `)

      const success = await syncListing(i, stats)
      
      if (success) {
        stats.synced++
        console.log('✅')
      } else {
        console.log('⏭️')
      }

      // Small delay to avoid rate limiting
      if (i < stats.total) {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(70))
    console.log('📊 Sync Summary')
    console.log('='.repeat(70))
    console.log(`Total listings on-chain:     ${stats.total}`)
    console.log(`Active listings:             ${stats.active}`)
    console.log(`Successfully synced:         ${stats.synced}`)
    console.log(`  ├─ Created:                ${stats.created}`)
    console.log(`  └─ Updated:                ${stats.updated}`)
    console.log(`Skipped (inactive/not found): ${stats.skipped}`)
    console.log(`Errors:                      ${stats.errors}`)

    if (stats.errorDetails.length > 0) {
      console.log('\n❌ Error Details:')
      stats.errorDetails.forEach(({ listingId, error }) => {
        console.log(`   Listing ${listingId}: ${error}`)
      })
    }

    console.log('\n' + '='.repeat(70))
    if (stats.errors === 0 && stats.synced === stats.active) {
      console.log('✅ All active listings synced successfully!')
    } else if (stats.synced > 0) {
      console.log(`✅ Sync completed with ${stats.synced} listings synced`)
      if (stats.errors > 0) {
        console.log(`⚠️  ${stats.errors} errors occurred (see details above)`)
      }
    } else {
      console.log('⚠️  No listings were synced')
    }
    console.log('='.repeat(70) + '\n')

  } catch (error: any) {
    console.error('\n❌ Fatal error:', error.message)
    console.error('Stack:', error.stack)
    process.exit(1)
  }
}

// Run the sync
syncAllListings()
  .then(() => {
    console.log('✨ Script completed')
    process.exit(0)
  })
  .catch((error) => {
    console.error('❌ Script failed:', error)
    process.exit(1)
  })

