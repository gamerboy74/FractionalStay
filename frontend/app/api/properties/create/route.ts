import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { logger } from "@/lib/logger";
import { DYNAMIC_ROUTE_CONFIG } from "@/lib/api-utils";
import { getNoCacheHeaders } from "@/lib/api-utils";
import { rateLimit } from "@/lib/rate-limit";
import {
  validatePropertyType,
  validatePropertyStatus,
  validateTokenId,
  validateWalletAddress,
} from "@/lib/input-validator";
import { sanitizeError, createErrorResponse } from "@/lib/api-errors";
import { NextRequest } from "next/server";
import { createPublicClient, http } from "viem";
import { arbitrumSepolia } from "viem/chains";
import { CONTRACTS, PROPERTY_SHARE_1155_ABI } from "@/lib/contracts";

// Disable Next.js caching - property creation is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic;
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate;
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache;

// Create public client for transaction verification
const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(
    process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL ||
      "https://sepolia-rollup.arbitrum.io/rpc"
  ),
});

/**
 * POST /api/properties/create
 * Save property to database after blockchain mint
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: "WRITE" });
    if (!rateLimitResult.success) {
      return NextResponse.json(
        {
          error: "Too many requests",
          message: "Rate limit exceeded. Please try again later.",
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            "X-RateLimit-Limit": rateLimitResult.limit.toString(),
            "X-RateLimit-Remaining": rateLimitResult.remaining.toString(),
            "X-RateLimit-Reset": rateLimitResult.reset.toString(),
            "Retry-After": Math.ceil(
              (rateLimitResult.reset - Date.now()) / 1000
            ).toString(),
          },
        }
      );
    }

    // Parse request body
    const body = await request.json();

    // Check if Supabase is configured
    if (!supabaseAdmin) {
      logger.warn("Property create attempted but Supabase not configured");
      return NextResponse.json(
        {
          message:
            "Database not configured - property saved to blockchain only",
        },
        { status: 200 }
      );
    }

    // Validate required fields
    const {
      token_id,
      seller_wallet,
      transaction_hash,
      name,
      description,
      location,
      address: propertyAddress,
      city,
      state,
      zipcode,
      property_type,
      total_shares,
      price_per_share,
      images,
      amenities,
      metadata_uri,
      status,
    } = body;

    if (
      !token_id ||
      !seller_wallet ||
      !name ||
      !location ||
      !property_type ||
      !transaction_hash
    ) {
      return createErrorResponse(
        "Missing required fields",
        400,
        "token_id, seller_wallet, transaction_hash, name, location, and property_type are required",
        "VALIDATION_ERROR"
      );
    }

    // Validate inputs
    let validatedTokenId: number;
    let validatedPropertyType: string;
    let validatedStatus: string;
    let normalizedAddress: string;

    // Validate wallet address (returns NextResponse on error)
    const walletValidation = validateWalletAddress(
      seller_wallet,
      "seller_wallet"
    );
    if (walletValidation instanceof NextResponse) {
      return walletValidation;
    }
    normalizedAddress = walletValidation;

    try {
      validatedTokenId = validateTokenId(token_id);
      validatedPropertyType = validatePropertyType(property_type);
      validatedStatus = validatePropertyStatus(status, "DRAFT");
    } catch (error) {
      return createErrorResponse(
        "Validation error",
        400,
        sanitizeError(error),
        "VALIDATION_ERROR"
      );
    }

    // Streamlined verification: Since frontend already validates tokenId on-chain,
    // we just verify transaction success, sender, and tokenId existence
    logger.info("Verifying transaction on-chain", {
      transaction_hash,
      token_id: validatedTokenId,
      seller_wallet: normalizedAddress,
    });

    try {
      // Get transaction receipt
      const receipt = await publicClient.getTransactionReceipt({
        hash: transaction_hash as `0x${string}`,
      });

      if (!receipt) {
        logger.error("Transaction receipt not found", { transaction_hash });
        return createErrorResponse(
          "Transaction verification failed",
          400,
          "Transaction not found on blockchain. It may still be pending.",
          "BLOCKCHAIN_ERROR"
        );
      }

      if (receipt.status !== "success") {
        logger.error("Transaction failed on blockchain", {
          transaction_hash,
          status: receipt.status,
        });
        return createErrorResponse(
          "Transaction verification failed",
          400,
          "Transaction was not successful on blockchain",
          "BLOCKCHAIN_ERROR"
        );
      }

      // Verify transaction was from the seller's wallet
      if (receipt.from.toLowerCase() !== normalizedAddress.toLowerCase()) {
        logger.error("Transaction sender mismatch", {
          expected: normalizedAddress,
          actual: receipt.from,
          transaction_hash,
        });
        return createErrorResponse(
          "Transaction verification failed",
          400,
          `Transaction was not sent from the seller's wallet. Expected: ${normalizedAddress}, Got: ${receipt.from}`,
          "BLOCKCHAIN_ERROR"
        );
      }

      // Verify tokenId exists on-chain and seller matches
      const { getContract } = await import("viem");
      const propertyContract = getContract({
        address: CONTRACTS.PropertyShare1155,
        abi: PROPERTY_SHARE_1155_ABI,
        client: publicClient,
      });

      const property = (await propertyContract.read.getProperty([
        BigInt(validatedTokenId),
      ])) as any;

      if (!property || !property.exists) {
        logger.error("TokenId does not exist on-chain", {
          tokenId: validatedTokenId,
          transaction_hash,
        });
        return createErrorResponse(
          "Transaction verification failed",
          400,
          `Property with tokenId ${validatedTokenId} does not exist on-chain. The transaction may have failed or the tokenId is incorrect.`,
          "BLOCKCHAIN_ERROR"
        );
      }

      // Verify the seller matches
      if (property.seller.toLowerCase() !== normalizedAddress.toLowerCase()) {
        logger.error("Property seller mismatch", {
          expected: normalizedAddress,
          actual: property.seller,
          tokenId: validatedTokenId,
        });
        return createErrorResponse(
          "Transaction verification failed",
          400,
          `Property seller mismatch. Expected: ${normalizedAddress}, Got: ${property.seller}`,
          "BLOCKCHAIN_ERROR"
        );
      }

      logger.info("Transaction verified successfully", {
        tokenId: validatedTokenId,
        seller: normalizedAddress,
        transaction_hash,
      });
    } catch (error: unknown) {
      logger.error("Failed to verify transaction on-chain", {
        error,
        tokenId: validatedTokenId,
        transaction_hash,
      });
      const sanitizedError = sanitizeError(error);
      return createErrorResponse(
        "Transaction verification failed",
        500,
        sanitizedError,
        "BLOCKCHAIN_ERROR"
      );
    }

    logger.info("Inserting property into database", {
      token_id,
      seller_wallet: normalizedAddress,
      name,
      property_type,
      status,
    });

    // Check if user exists (foreign key requirement)
    const { data: userData, error: userError } = await (supabaseAdmin as any)
      .from("users")
      .select("wallet_address")
      .eq("wallet_address", normalizedAddress)
      .single();

    if (userError || !userData) {
      logger.warn("User not found in database, creating basic user entry", {
        wallet: normalizedAddress,
      });

      // Create basic user entry if doesn't exist
      await (supabaseAdmin as any)
        .from("users")
        .insert([
          {
            wallet_address: normalizedAddress,
            role: "SELLER",
            kyc_status: "NONE",
            name: "Seller", // Default name
            email: `${normalizedAddress.slice(0, 10)}@temp.com`, // Temporary email
          },
        ])
        .select()
        .single();

      logger.info("Created basic user entry for seller", {
        wallet: normalizedAddress,
      });
    }

    const { data, error } = await (supabaseAdmin as any)
      .from("properties")
      .insert([
        {
          token_id: validatedTokenId, // INTEGER, not String
          seller_wallet: normalizedAddress,
          name,
          description,
          location,
          address: propertyAddress || location,
          city: city || "Unknown",
          state: state || "Unknown",
          zipcode: zipcode || "000000",
          property_type: validatedPropertyType, // Already validated and uppercase
          total_shares: Number(total_shares) || 100,
          price_per_share,
          images: images || [],
          amenities: amenities || [],
          metadata_uri,
          status: validatedStatus, // Already validated and uppercase
        },
      ])
      .select()
      .single();

    if (error) {
      logger.error("Failed to save property to database", {
        error,
        token_id,
        property_type,
      });
      throw error;
    }

    logger.info("Property saved to database", {
      token_id: validatedTokenId,
      name,
      owner: normalizedAddress,
    });

    return NextResponse.json({
      success: true,
      property: data,
    });
  } catch (error: unknown) {
    logger.error("Error in property create API", error);
    const sanitizedError = sanitizeError(error);
    return createErrorResponse(
      "Failed to save property",
      500,
      sanitizedError,
      "INTERNAL_ERROR"
    );
  }
}
