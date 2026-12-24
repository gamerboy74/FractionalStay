import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getPublicClient } from '@/lib/relayer'
import { CONTRACTS, ZK_REGISTRY_ABI, IDENTITY_SBT_ABI } from '@/lib/contracts'
import { logger } from '@/lib/logger'
import { getAddress } from 'viem'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse, handleNotFoundError } from '@/lib/api-errors'
import { validateWalletAddress } from '@/lib/input-validator'

// Disable Next.js caching - explorer data includes real-time blockchain data
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

/**
 * GET /api/explorer/[wallet]
 * Fetch proof data from database and on-chain contracts
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { wallet: string } }
) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'READ' });
    if (!rateLimitResult.success) {
      return NextResponse.json(
        {
          error: 'Too many requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.reset.toString(),
            'Retry-After': Math.ceil(
              (rateLimitResult.reset - Date.now()) / 1000
            ).toString(),
            ...getNoCacheHeaders(),
          },
        }
      );
    }

    // Validate wallet address
    const validatedWallet = validateWalletAddress(params.wallet, 'wallet');
    if (validatedWallet instanceof NextResponse) {
      return validatedWallet;
    }

    const wallet = validatedWallet.toLowerCase();

    if (!supabaseAdmin) {
      return createErrorResponse('Database not configured', 500, undefined, 'CONFIG_ERROR');
    }

    // Get user data from database
    const { data: user, error: userError } = await (supabaseAdmin as any)
      .from('users')
      .select('*')
      .eq('wallet_address', wallet)
      .single()

    if (userError || !user) {
      logger.warn('User not found in database', { error: userError, wallet })
      return handleNotFoundError('User')
    }

    // Check if user has proof and SBT
    if (!user.proof_hash || !user.sbt_token_id) {
      return NextResponse.json({
        verified: false,
        message: 'User has not been verified with ZK proof and SBT',
        wallet
      })
    }

    // Fetch on-chain data from contracts
    const publicClient = getPublicClient()
    const walletAddress = getAddress(wallet)

    let onChainProof = null
    let onChainSBT = null

    try {
      // Fetch proof from ZKRegistry
      const proofData = await publicClient.readContract({
        address: CONTRACTS.ZKRegistry,
        abi: ZK_REGISTRY_ABI,
        functionName: 'getProof',
        args: [walletAddress]
      })

      if (proofData && proofData[0] !== '0x0000000000000000000000000000000000000000000000000000000000000000') {
        onChainProof = {
          proofHash: proofData[0],
          timestamp: Number(proofData[1]),
          provider: proofData[2],
          submittedBy: proofData[3]
        }
      }
    } catch (error) {
      logger.warn('Failed to fetch proof from on-chain', { error, wallet })
    }

    try {
      // Fetch SBT data from IdentitySBT
      const sbtTokenId = BigInt(user.sbt_token_id)
      const sbtOwner = await publicClient.readContract({
        address: CONTRACTS.IdentitySBT,
        abi: IDENTITY_SBT_ABI,
        functionName: 'ownerOf',
        args: [sbtTokenId]
      })

      const sbtTokenURI = await publicClient.readContract({
        address: CONTRACTS.IdentitySBT,
        abi: IDENTITY_SBT_ABI,
        functionName: 'tokenURI',
        args: [sbtTokenId]
      })

      if (sbtOwner && sbtOwner.toLowerCase() === wallet.toLowerCase()) {
        onChainSBT = {
          tokenId: Number(sbtTokenId),
          owner: sbtOwner,
          metadataURI: sbtTokenURI
        }
      }
    } catch (error) {
      logger.warn('Failed to fetch SBT from on-chain', { error, wallet })
    }

    // Combine database and on-chain data
    const response = {
      verified: true,
      wallet: wallet,
      proof: {
        hash: user.proof_hash,
        txHash: user.proof_tx_hash,
        provider: user.proof_provider || 'FractionalStay KYC',
        verifiedAt: user.verified_at,
        onChain: onChainProof ? {
          proofHash: onChainProof.proofHash,
          timestamp: onChainProof.timestamp,
          provider: onChainProof.provider,
          submittedBy: onChainProof.submittedBy
        } : null
      },
      sbt: {
        tokenId: user.sbt_token_id,
        metadataCID: user.sbt_metadata_cid,
        onChain: onChainSBT ? {
          tokenId: onChainSBT.tokenId,
          owner: onChainSBT.owner,
          metadataURI: onChainSBT.metadataURI
        } : null
      },
      user: {
        name: user.name,
        email: user.email,
        role: user.role
      }
    }

    logger.info('Explorer data fetched', {
      wallet,
      hasProof: !!user.proof_hash,
      hasSBT: !!user.sbt_token_id,
      onChainProof: !!onChainProof,
      onChainSBT: !!onChainSBT
    })

    return NextResponse.json(response, {
      headers: getNoCacheHeaders(),
    })
  } catch (error: unknown) {
    logger.error('Explorer API error', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to fetch explorer data',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}




