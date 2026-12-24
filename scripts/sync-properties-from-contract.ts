import { createClient } from '@supabase/supabase-js'
import { createPublicClient, http, getAddress, formatUnits } from 'viem'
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
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

const PROPERTY_CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_PROPERTY_TOKEN_ADDRESS
const RPC_URL = process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL || 'https://sepolia-rollup.arbitrum.io/rpc'

if (!PROPERTY_CONTRACT_ADDRESS) {
  console.error('❌ Missing NEXT_PUBLIC_PROPERTY_TOKEN_ADDRESS')
  process.exit(1)
}

const PROPERTY_SHARE_1155_ABI = [
  {
    name: "getProperty",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      {
        type: "tuple",
        components: [
          { name: "name", type: "string" },
          { name: "location", type: "string" },
          { name: "totalShares", type: "uint256" },
          { name: "pricePerShare", type: "uint256" },
          { name: "seller", type: "address" },
          { name: "exists", type: "bool" },
        ],
      },
    ],
  },
  {
    name: "propertyCount",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "uri",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "string" }],
  },
] as const

const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(RPC_URL),
})

interface PropertyData {
  name: string
  location: string
  totalShares: bigint
  pricePerShare: bigint
  seller: `0x${string}`
  exists: boolean
}

interface IPFSMetadata {
  name?: string
  description?: string
  image?: string
  images?: string[]
  amenities?: string[]
  property_type?: string
  [key: string]: any
}

/**
 * Fetch metadata from IPFS
 */
async function fetchMetadataFromIPFS(metadataUri: string): Promise<IPFSMetadata | null> {
  try {
    // Convert ipfs:// to gateway URL
    const gatewayUrl = metadataUri.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')
    const response = await fetch(gatewayUrl)
    
    if (!response.ok) {
      console.warn(`   ⚠️  Could not fetch metadata from ${gatewayUrl}`)
      return null
    }
    
    const metadata = await response.json() as IPFSMetadata
    return metadata
  } catch (error) {
    console.warn(`   ⚠️  Error fetching metadata: ${error instanceof Error ? error.message : String(error)}`)
    return null
  }
}

/**
 * Parse location string into address components
 */
function parseLocation(location: string): { city: string; state: string; address: string; zipcode: string } {
  const parts = location.split(',').map(s => s.trim())
  
  // Try to extract city, state, zipcode
  let city = 'Unknown City'
  let state = 'Unknown State'
  let zipcode = '000000'
  let address = location.toLowerCase()
  
  if (parts.length >= 1) {
    city = parts[0]
  }
  if (parts.length >= 2) {
    state = parts[1]
  }
  if (parts.length >= 3) {
    // Check if last part is a zipcode (numeric)
    const lastPart = parts[parts.length - 1]
    if (/^\d+$/.test(lastPart)) {
      zipcode = lastPart
      address = parts.slice(0, -1).join(', ').toLowerCase()
    } else {
      address = parts.join(', ').toLowerCase()
    }
  }
  
  return { city, state, address, zipcode }
}

/**
 * Sync a single property from contract to database
 */
async function syncProperty(tokenId: number): Promise<boolean> {
  try {
    console.log(`\n   📋 Fetching property #${tokenId} from contract...`)
    
    // Fetch property data from contract
    const property = await publicClient.readContract({
      address: PROPERTY_CONTRACT_ADDRESS as `0x${string}`,
      abi: PROPERTY_SHARE_1155_ABI,
      functionName: 'getProperty',
      args: [BigInt(tokenId)],
    }) as PropertyData

    if (!property.exists) {
      console.log(`   ⏭️  Property #${tokenId} does not exist on contract, skipping...`)
      return false
    }

    console.log(`   ✅ Found property: ${property.name}`)
    console.log(`      Location: ${property.location}`)
    console.log(`      Seller: ${property.seller}`)
    console.log(`      Total Shares: ${property.totalShares}`)
    console.log(`      Price/Share: ${formatUnits(property.pricePerShare, 6)} USDC`)

    // Fetch metadata URI
    let metadataUri = ''
    let metadata: IPFSMetadata | null = null
    
    try {
      const uri = await publicClient.readContract({
        address: PROPERTY_CONTRACT_ADDRESS as `0x${string}`,
        abi: PROPERTY_SHARE_1155_ABI,
        functionName: 'uri',
        args: [BigInt(tokenId)],
      }) as string

      if (uri && uri !== '') {
        metadataUri = uri
        console.log(`   📦 Metadata URI: ${metadataUri}`)
        
        // Fetch metadata from IPFS
        metadata = await fetchMetadataFromIPFS(metadataUri)
        if (metadata) {
          console.log(`   ✅ Fetched metadata from IPFS`)
        }
      }
    } catch (error) {
      console.warn(`   ⚠️  Could not fetch metadata URI: ${error instanceof Error ? error.message : String(error)}`)
    }

    // Parse location into components
    const { city, state, address, zipcode } = parseLocation(property.location)

    // Extract data from metadata or use defaults
    const description = metadata?.description || `Property located at ${property.location}`
    const images = metadata?.images || (metadata?.image ? [metadata.image] : [])
    const amenities = metadata?.amenities || []
    const propertyType = metadata?.property_type || 'APARTMENT'
    
    // Ensure property_type is uppercase and valid
    const validPropertyTypes = ['APARTMENT', 'VILLA', 'LAND', 'COMMERCIAL']
    const validatedPropertyType = validPropertyTypes.includes(propertyType.toUpperCase()) 
      ? propertyType.toUpperCase() 
      : 'APARTMENT'

    // Ensure token entry exists (for foreign key constraint)
    try {
      const { data: existingToken } = await supabase
        .from('token')
        .select('id')
        .eq('id', tokenId)
        .single()

      if (!existingToken) {
        console.log(`   🔑 Creating token entry for token_id ${tokenId}...`)
        const { error: tokenError } = await supabase
          .from('token')
          .insert({ id: tokenId })

        if (tokenError && !tokenError.message.includes('duplicate')) {
          console.warn(`   ⚠️  Could not create token entry: ${tokenError.message}`)
        }
      }
    } catch (error: any) {
      // Token table might not exist or foreign key might be disabled
      // Continue anyway - the property insert will fail if there's a real constraint issue
      console.warn(`   ⚠️  Token table check failed: ${error.message}`)
    }

    // Prepare property data for database
    const propertyData = {
      token_id: tokenId,
      seller_wallet: getAddress(property.seller).toLowerCase(),
      name: property.name,
      location: property.location,
      address: address,
      city: city,
      state: state,
      zipcode: zipcode,
      description: description,
      property_type: validatedPropertyType,
      total_shares: Number(property.totalShares),
      price_per_share: formatUnits(property.pricePerShare, 6), // Convert from 6 decimals to string
      images: images.length > 0 ? images : [],
      amenities: amenities.length > 0 ? amenities : [],
      metadata_uri: metadataUri || '',
      listing_date: new Date().toISOString(),
      status: 'ACTIVE',
    }

    // Check if property already exists
    const { data: existingProperty } = await supabase
      .from('properties')
      .select('id, token_id')
      .eq('token_id', tokenId)
      .single()

    if (existingProperty) {
      console.log(`   🔄 Updating existing property in database...`)
      const { error: updateError } = await supabase
        .from('properties')
        .update({
          ...propertyData,
          updated_at: new Date().toISOString(),
        })
        .eq('token_id', tokenId)

      if (updateError) {
        console.error(`   ❌ Error updating property: ${updateError.message}`)
        return false
      }
      console.log(`   ✅ Property #${tokenId} updated successfully`)
    } else {
      console.log(`   ➕ Creating new property in database...`)
      
      // Ensure user exists in database
      const sellerWallet = getAddress(property.seller).toLowerCase()
      const { data: existingUser } = await supabase
        .from('users')
        .select('wallet_address')
        .eq('wallet_address', sellerWallet)
        .single()

      if (!existingUser) {
        console.log(`   👤 Creating user entry for seller...`)
        await supabase
          .from('users')
          .insert({
            wallet_address: sellerWallet,
            role: 'SELLER',
            kyc_status: 'NONE',
            name: 'Seller',
            email: `${sellerWallet.slice(0, 10)}@temp.com`,
          })
      }

      const { error: insertError } = await supabase
        .from('properties')
        .insert(propertyData)

      if (insertError) {
        console.error(`   ❌ Error inserting property: ${insertError.message}`)
        return false
      }
      console.log(`   ✅ Property #${tokenId} created successfully`)
    }

    return true
  } catch (error: any) {
    console.error(`   ❌ Error syncing property #${tokenId}:`, error.message)
    if (error.message?.includes('Property does not exist')) {
      return false
    }
    return false
  }
}

/**
 * Main sync function
 */
async function syncAllProperties() {
  console.log('🏠 FractionalEstate Property Sync')
  console.log('='.repeat(60))
  console.log(`\n📡 Connecting to blockchain...`)
  console.log(`   Contract: ${PROPERTY_CONTRACT_ADDRESS}`)
  console.log(`   RPC: ${RPC_URL}`)

  try {
    // Get total property count
    console.log(`\n🔍 Fetching property count from contract...`)
    const propertyCount = await publicClient.readContract({
      address: PROPERTY_CONTRACT_ADDRESS as `0x${string}`,
      abi: PROPERTY_SHARE_1155_ABI,
      functionName: 'propertyCount',
    })

    const count = Number(propertyCount)
    console.log(`\n📊 Found ${count} total properties on-chain\n`)

    if (count === 0) {
      console.log('⚠️  No properties found on-chain')
      return
    }

    let successCount = 0
    let failCount = 0
    let skipCount = 0

    // Sync each property
    for (let tokenId = 1; tokenId <= count; tokenId++) {
      console.log(`\n${'='.repeat(60)}`)
      console.log(`Syncing property ${tokenId}/${count}`)
      console.log('='.repeat(60))

      const result = await syncProperty(tokenId)
      
      if (result) {
        successCount++
      } else {
        // Check if property exists but failed to sync
        try {
          const property = await publicClient.readContract({
            address: PROPERTY_CONTRACT_ADDRESS as `0x${string}`,
            abi: PROPERTY_SHARE_1155_ABI,
            functionName: 'getProperty',
            args: [BigInt(tokenId)],
          }) as PropertyData

          if (!property.exists) {
            skipCount++
          } else {
            failCount++
          }
        } catch {
          skipCount++
        }
      }

      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 500))
    }

    console.log('\n' + '='.repeat(60))
    console.log('📊 Sync Summary')
    console.log('='.repeat(60))
    console.log(`   Total properties on-chain: ${count}`)
    console.log(`   ✅ Successfully synced: ${successCount}`)
    console.log(`   ❌ Failed: ${failCount}`)
    console.log(`   ⏭️  Skipped (not exists): ${skipCount}`)
    console.log('='.repeat(60))
    console.log('\n✅ Sync complete!')
  } catch (error: any) {
    console.error('\n❌ Fatal error:', error.message)
    console.error(error)
    process.exit(1)
  }
}

// Run the sync
syncAllProperties().catch(console.error)

