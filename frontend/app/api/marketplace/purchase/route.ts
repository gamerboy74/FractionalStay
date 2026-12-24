import { NextResponse } from "next/server";
import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { logger } from "@/lib/logger";
import { DYNAMIC_ROUTE_CONFIG } from "@/lib/api-utils";
import { getNoCacheHeaders } from "@/lib/api-utils";
import { rateLimit } from "@/lib/rate-limit";
import { authenticateRequest } from "@/lib/auth-middleware";
import {
  validateWalletAddress,
  validateInteger,
  validateTokenId,
} from "@/lib/input-validator";
import {
  sanitizeError,
  createErrorResponse,
  handleAuthError,
} from "@/lib/api-errors";

// Disable Next.js caching - purchase is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic;
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate;
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache;

/**
 * POST /api/marketplace/purchase
 * Update marketplace listing status to SOLD after successful purchase
 * and update buyer's portfolio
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

    // Parse request body first (before authentication to avoid consuming stream twice)
    const body = await request.json();

    // Authentication - verify wallet signature (pass body to avoid re-parsing)
    const authResult = await authenticateRequest(request, true, body);
    if (!authResult.success || !authResult.walletAddress) {
      return handleAuthError(authResult.error || "Authentication required");
    }
    const {
      listingId,
      buyerWallet,
      sellerWallet,
      tokenId,
      sharesAmount,
      totalPrice,
      transactionHash,
    } = body;

    // Validate required fields
    if (!listingId || !buyerWallet || !tokenId || !sharesAmount) {
      return createErrorResponse(
        "Missing required fields",
        400,
        "listingId, buyerWallet, tokenId, and sharesAmount are required",
        "VALIDATION_ERROR"
      );
    }

    // Validate inputs
    let validatedBuyerWallet: string;
    let validatedTokenId: number;
    let validatedSharesAmount: number;

    // Validate wallet address (returns NextResponse on error)
    const buyerWalletValidation = validateWalletAddress(buyerWallet, 'buyerWallet')
    if (buyerWalletValidation instanceof NextResponse) {
      return buyerWalletValidation
    }
    validatedBuyerWallet = buyerWalletValidation

    try {
      validatedTokenId = validateTokenId(tokenId);
      const sharesAmountResult = validateInteger(
        sharesAmount,
        "Shares amount",
        1,
        undefined
      );
      if (sharesAmountResult instanceof NextResponse) {
        return sharesAmountResult;
      }
      validatedSharesAmount = sharesAmountResult;

      // Verify buyer wallet matches authenticated wallet
      if (
        authResult.walletAddress.toLowerCase() !==
        validatedBuyerWallet.toLowerCase()
      ) {
        return handleAuthError(
          "Wallet address mismatch. You can only purchase with your own wallet."
        );
      }
    } catch (error) {
      return createErrorResponse(
        "Validation error",
        400,
        sanitizeError(error),
        "VALIDATION_ERROR"
      );
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: "Database not configured" },
        { status: 503 }
      );
    }

    logger.info("Processing marketplace purchase", {
      listingId,
      buyerWallet: validatedBuyerWallet,
      tokenId: validatedTokenId,
      sharesAmount: validatedSharesAmount,
    });

    // Get current listing to check if this is a partial purchase
    const { data: currentListing } = await (supabaseAdmin as any)
      .from("marketplace_listings")
      .select("shares_amount, status, price_per_share")
      .eq("listing_id", listingId)
      .single();

    if (!currentListing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    // Ensure proper type conversion for current shares
    const currentShares =
      typeof currentListing.shares_amount === "string"
        ? parseInt(currentListing.shares_amount, 10)
        : Number(currentListing.shares_amount);

    if (isNaN(currentShares) || currentShares < 0) {
      logger.error("Invalid current shares_amount in listing", {
        currentListing: currentListing.shares_amount,
        currentShares,
        listingId,
      });
      return NextResponse.json(
        { error: "Invalid listing shares amount" },
        { status: 400 }
      );
    }

    if (validatedSharesAmount > currentShares) {
      logger.error("Purchase amount exceeds available shares", {
        sharesAmountNum: validatedSharesAmount,
        currentShares,
        listingId,
      });
      return createErrorResponse(
        "Purchase amount exceeds available shares",
        400,
        undefined,
        "VALIDATION_ERROR"
      );
    }

    const remainingShares = currentShares - validatedSharesAmount;
    const isFullPurchase = remainingShares === 0;
    const pricePerShare = parseFloat(currentListing.price_per_share) || 0;
    const updatedTotalPrice = remainingShares * pricePerShare;

    logger.info("Calculating remaining shares", {
      listingId,
      currentShares,
      sharesAmountNum: validatedSharesAmount,
      remainingShares,
      isFullPurchase,
    });

    // Update listing: reduce shares_amount, recalculate total_price, mark as SOLD if all shares purchased
    const { error: updateError } = await (supabaseAdmin as any)
      .from("marketplace_listings")
      .update({
        shares_amount: remainingShares,
        total_price: updatedTotalPrice.toString(),
        status: isFullPurchase ? "SOLD" : "ACTIVE",
        updated_at: new Date().toISOString(),
      })
      .eq("listing_id", listingId);

    if (updateError) {
      logger.error("Error updating listing", { error: updateError, listingId });
      // Don't fail the request, just log the error
    } else {
      logger.info("Listing updated", {
        listingId,
        remainingShares,
        isFullPurchase,
      });
    }

    // Get property details
    const { data: property } = await (supabaseAdmin as any)
      .from("properties")
      .select("name, price_per_share")
      .eq("token_id", tokenId)
      .single();

    // Check if buyer already has a portfolio entry for this property
    const { data: existingPortfolio } = await (supabaseAdmin as any)
      .from("user_portfolios")
      .select("*")
      .eq("user_wallet", buyerWallet.toLowerCase())
      .eq("token_id", tokenId)
      .single();

    if (existingPortfolio) {
      // Update existing portfolio entry
      // Ensure proper type conversion
      const currentBuyerShares =
        typeof existingPortfolio.shares_owned === "string"
          ? parseInt(existingPortfolio.shares_owned, 10)
          : Number(existingPortfolio.shares_owned);

      // Ensure total_invested is properly converted
      const currentTotalInvested =
        typeof existingPortfolio.total_invested === "string"
          ? parseFloat(existingPortfolio.total_invested)
          : Number(existingPortfolio.total_invested) || 0;

      // Ensure totalPrice is properly converted
      const purchasePrice =
        typeof totalPrice === "string"
          ? parseFloat(totalPrice)
          : Number(totalPrice) || 0;

      const newShares = currentBuyerShares + validatedSharesAmount;
      const newTotalInvested = currentTotalInvested + purchasePrice;

      logger.info("Updating buyer portfolio", {
        buyerWallet: validatedBuyerWallet,
        tokenId: validatedTokenId,
        currentShares: currentBuyerShares,
        sharesToAdd: validatedSharesAmount,
        newShares,
        currentTotalInvested,
        purchasePrice,
        newTotalInvested,
        originalTotalPrice: totalPrice,
        originalTotalInvested: existingPortfolio.total_invested,
      });

      // Validate calculated values
      if (isNaN(newShares) || newShares < 0) {
        logger.error("Invalid newShares calculated", {
          newShares,
          currentBuyerShares,
          sharesAmountNum: validatedSharesAmount,
        });
        return createErrorResponse(
          "Invalid shares calculation",
          500,
          undefined,
          "CALCULATION_ERROR"
        );
      }

      if (isNaN(newTotalInvested) || newTotalInvested < 0) {
        logger.error("Invalid newTotalInvested calculated", {
          newTotalInvested,
          currentTotalInvested,
          purchasePrice,
        });
        return createErrorResponse(
          "Invalid investment calculation",
          500,
          undefined,
          "CALCULATION_ERROR"
        );
      }

      const { error: portfolioError } = await (supabaseAdmin as any)
        .from("user_portfolios")
        .update({
          shares_owned: newShares,
          total_invested: newTotalInvested.toFixed(2), // Use toFixed to ensure proper decimal format
          last_updated: new Date().toISOString(),
        })
        .eq("id", existingPortfolio.id);

      if (portfolioError) {
        logger.error("Error updating portfolio", {
          error: portfolioError,
          buyerWallet: validatedBuyerWallet,
          tokenId: validatedTokenId,
        });
      } else {
        logger.info("Portfolio updated for existing holding", {
          buyerWallet: validatedBuyerWallet,
          tokenId: validatedTokenId,
          newShares,
        });
      }
    } else {
      // Create new portfolio entry
      // Ensure totalPrice is properly converted
      const purchasePrice =
        typeof totalPrice === "string"
          ? parseFloat(totalPrice)
          : Number(totalPrice) || 0;

      if (isNaN(purchasePrice) || purchasePrice < 0) {
        logger.error("Invalid purchasePrice for new portfolio", {
          totalPrice,
          purchasePrice,
        });
        return createErrorResponse(
          "Invalid purchase price",
          400,
          undefined,
          "VALIDATION_ERROR"
        );
      }

      const { error: portfolioError } = await (supabaseAdmin as any)
        .from("user_portfolios")
        .insert({
          user_wallet: validatedBuyerWallet,
          token_id: validatedTokenId,
          property_name: property?.name || `Property #${validatedTokenId}`,
          shares_owned: validatedSharesAmount,
          total_invested: purchasePrice.toFixed(2), // Use toFixed to ensure proper decimal format
          total_rewards_claimed: "0",
          last_updated: new Date().toISOString(),
        });

      if (portfolioError) {
        logger.error("Error creating portfolio entry", {
          error: portfolioError,
          buyerWallet: validatedBuyerWallet,
          tokenId: validatedTokenId,
        });
      } else {
        logger.info("New portfolio entry created", {
          buyerWallet: validatedBuyerWallet,
          tokenId: validatedTokenId,
          sharesAmount: validatedSharesAmount,
        });
      }
    }

    // IMPORTANT: DO NOT update seller's portfolio here!
    // When a listing is created, the shares are transferred from seller to marketplace (escrow).
    // The indexer's TransferSingle event handler already subtracts those shares from the seller's portfolio.
    // When the purchase happens, the shares are transferred from marketplace to buyer.
    // The indexer's TransferSingle event handler adds those shares to the buyer's portfolio.
    // The seller's portfolio was already updated when the listing was created, so we should NOT subtract again here.
    //
    // If we subtract here, we'd be doing DOUBLE SUBTRACTION:
    // 1. When listing created: seller -> marketplace (indexer subtracts from seller) ✅
    // 2. When purchase happens: marketplace -> buyer (indexer adds to buyer) ✅
    // 3. If we subtract here: we'd subtract again from seller ❌ (WRONG!)
    //
    // The seller's portfolio is managed by the indexer via TransferSingle events.
    // This API route should only update the buyer's portfolio and marketplace listing status.

    if (sellerWallet) {
      logger.info(
        "Seller portfolio update skipped - handled by indexer TransferSingle events",
        {
          sellerWallet,
          tokenId: validatedTokenId,
          soldShares: validatedSharesAmount,
          note: "Seller shares were already subtracted when listing was created",
        }
      );
    }

    // Create marketplace transaction record (optional - for history)
    const { error: txError } = await (supabaseAdmin as any)
      .from("marketplace_transactions")
      .insert({
        listing_id: listingId,
        buyer_wallet: validatedBuyerWallet,
        seller_wallet: sellerWallet?.toLowerCase(),
        token_id: validatedTokenId,
        shares_amount: validatedSharesAmount,
        price_per_share: (
          parseFloat(totalPrice) / validatedSharesAmount
        ).toString(),
        total_price: totalPrice.toString(),
        transaction_hash: transactionHash,
        completed_at: new Date().toISOString(),
      });

    if (txError) {
      logger.warn("Could not create transaction record", { error: txError });
      // Transaction table might not exist, that's okay
    }

    logger.info("Marketplace purchase processed successfully", {
      listingId,
      buyerWallet: validatedBuyerWallet,
    });

    return NextResponse.json({
      success: true,
      message: "Purchase recorded successfully",
    });
  } catch (error: unknown) {
    logger.error("Error in purchase API", error);
    const sanitizedError = sanitizeError(error);
    return createErrorResponse(
      "Internal server error",
      500,
      sanitizedError,
      "INTERNAL_ERROR"
    );
  }
}
