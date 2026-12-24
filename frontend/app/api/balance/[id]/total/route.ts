import { NextRequest, NextResponse } from "next/server";
import { createPublicClient, http } from "viem";
import { arbitrumSepolia } from "viem/chains";
import { DYNAMIC_ROUTE_CONFIG } from "@/lib/api-utils";
import { getNoCacheHeaders } from "@/lib/api-utils";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { sanitizeError, createErrorResponse } from "@/lib/api-errors";
import { validateNumber } from "@/lib/input-validator";
import { CONTRACTS, PROPERTY_SHARE_1155_ABI } from "@/lib/contracts";

// Disable Next.js caching - balance is real-time blockchain data
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic;
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate;
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache;

const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(
    process.env.NEXT_PUBLIC_RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc"
  ),
});

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: "READ" });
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
            ...getNoCacheHeaders(),
          },
        }
      );
    }

    // Validate token ID
    const validatedTokenId = validateNumber(params.id, "tokenId", 0);
    if (validatedTokenId instanceof NextResponse) {
      return validatedTokenId;
    }

    const tokenId = BigInt(validatedTokenId);

    if (
      !CONTRACTS.PropertyShare1155 ||
      CONTRACTS.PropertyShare1155 ===
        "0x0000000000000000000000000000000000000000"
    ) {
      return createErrorResponse(
        "Contract address not configured",
        500,
        undefined,
        "CONFIG_ERROR"
      );
    }

    const totalSupply = await publicClient.readContract({
      address: CONTRACTS.PropertyShare1155,
      abi: PROPERTY_SHARE_1155_ABI,
      functionName: "totalSupply",
      args: [tokenId],
    });

    return NextResponse.json(totalSupply.toString(), {
      headers: getNoCacheHeaders(),
    });
  } catch (error: unknown) {
    logger.error("Error fetching total supply", error);
    const sanitizedError = sanitizeError(error);
    return createErrorResponse(
      "Failed to fetch total supply",
      500,
      sanitizedError,
      "BLOCKCHAIN_ERROR"
    );
  }
}
