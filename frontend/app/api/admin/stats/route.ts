import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase";
import { DYNAMIC_ROUTE_CONFIG, getNoCacheHeaders } from "@/lib/api-utils";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { sanitizeError, createErrorResponse } from "@/lib/api-errors";
import { withRole } from "@/lib/auth-middleware";

// Disable Next.js caching - admin stats are dynamic
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic;
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate;
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache;

interface Activity {
  icon: string;
  title: string;
  description: string;
  time: string;
  type:
    | "USER_REGISTRATION"
    | "PROPERTY_CREATED"
    | "KYC_SUBMITTED"
    | "KYC_APPROVED"
    | "KYC_REJECTED"
    | "TRANSACTION"
    | "MARKETPLACE_LISTING"
    | "RENT_DEPOSIT"
    | "PROPERTY_STATUS_CHANGE";
  link?: string;
  metadata?: Record<string, any>;
  timestamp: string; // ISO string for sorting
}

export async function GET(request: NextRequest) {
  return withRole(request, "ADMIN", async (walletAddress, role) => {
    try {
      // Rate limiting - use wallet address for authenticated users (higher limits)
      const rateLimitResult = await rateLimit(request, { 
        routeType: "ADMIN",
        walletAddress: walletAddress // Pass wallet address for higher limits
      });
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

      const supabase = createClient();
      if (!supabase) {
        return createErrorResponse(
          "Database connection failed",
          500,
          undefined,
          "CONFIG_ERROR"
        );
      }

      // Get pagination parameters for recent activity
      const { searchParams } = new URL(request.url);
      const activityLimit = Math.min(
        Math.max(1, parseInt(searchParams.get("activityLimit") || "20", 10)),
        50 // Max 50 activities per request
      );
      const activityCursor = searchParams.get("activityCursor"); // ISO timestamp string
      const activityBefore = activityCursor ? new Date(activityCursor) : null;

      // Parallelize all count queries for better performance
      const [
        { count: totalUsers },
        { count: totalProperties },
        { count: pendingKYC },
        { count: approvedKYC },
        { count: activeListings },
      ] = await Promise.all([
        supabase.from("users").select("*", { count: "exact", head: true }),
        supabase.from("properties").select("*", { count: "exact", head: true }),
        supabase
          .from("kyc_documents")
          .select("*", { count: "exact", head: true })
          .eq("status", "PENDING"),
        supabase
          .from("kyc_documents")
          .select("*", { count: "exact", head: true })
          .eq("status", "APPROVED"),
        supabase
          .from("properties")
          .select("*", { count: "exact", head: true })
          .eq("status", "ACTIVE"),
      ]);

      // Get total investment from portfolios - parallelize with other queries
      // Use aggregation query if possible, otherwise fetch and sum
      const { data: portfolios } = await supabase
        .from("user_portfolios")
        .select("total_invested"); // Only select the field we need

      let totalInvestment = 0;
      if (portfolios) {
        // Sum in parallel with other operations (already parallelized above)
        totalInvestment = portfolios.reduce((sum: number, p: any) => {
          const value = parseFloat(p.total_invested || '0')
          return sum + (isNaN(value) ? 0 : value)
        }, 0)
      }

      // Fetch comprehensive recent activity from all sources with individual error handling
      // Each query is wrapped to prevent one failure from breaking all
      // Add timeout wrapper to prevent hanging queries
      const queryWithTimeout = async <T>(
        query: PromiseLike<T> | Promise<T>,
        timeoutMs: number = 5000
      ): Promise<T> => {
        return Promise.race([
          Promise.resolve(query),
          new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error("Query timeout")), timeoutMs)
          ),
        ]);
      };

      // Optimized query builder - only fetch what we need, use indexes
      // Calculate per-source limits based on total limit (distribute evenly)
      const perSourceLimit = Math.ceil(activityLimit / 7); // 7 data sources

      const activityQueries = await Promise.allSettled([
        // Recent user registrations - optimized: only select needed fields, use index on created_at
        queryWithTimeout(
          supabase
            .from("users")
            .select("wallet_address, name, email, created_at")
            .order("created_at", { ascending: false })
            .limit(perSourceLimit)
            .then((result: any) => {
              // Apply cursor filter if provided
              if (activityBefore && result?.data) {
                result.data = result.data.filter(
                  (item: any) =>
                    item.created_at &&
                    new Date(item.created_at) < activityBefore
                );
              }
              if (result?.error) {
                logger.warn("Error fetching recent users", {
                  error: result.error,
                });
                return { data: null, error: result.error };
              }
              return result;
            }),
          5000
        ).catch((error) => {
          logger.warn("Timeout or error fetching recent users", { error });
          return { data: null, error };
        }),
        // Recent property creations - optimized: use index on created_at
        queryWithTimeout(
          supabase
            .from("properties")
            .select("id, token_id, name, created_at")
            .order("created_at", { ascending: false })
            .limit(perSourceLimit)
            .then((result: any) => {
              // Apply cursor filter if provided
              if (activityBefore && result?.data) {
                result.data = result.data.filter(
                  (item: any) =>
                    item.created_at &&
                    new Date(item.created_at) < activityBefore
                );
              }
              if (result?.error) {
                logger.warn("Error fetching recent properties", {
                  error: result.error,
                });
                return { data: null, error: result.error };
              }
              return result;
            }),
          5000
        ).catch((error) => {
          logger.warn("Timeout or error fetching recent properties", { error });
          return { data: null, error };
        }),
        // Recent KYC activities - optimized: use index on submitted_at
        queryWithTimeout(
          supabase
            .from("kyc_documents")
            .select(
              "wallet_address, full_name, status, submitted_at, reviewed_at"
            )
            .order("submitted_at", { ascending: false })
            .limit(perSourceLimit)
            .then((result: any) => {
              // Apply cursor filter if provided
              if (activityBefore && result?.data) {
                result.data = result.data.filter((item: any) => {
                  const timestamp = item.reviewed_at || item.submitted_at;
                  return timestamp && new Date(timestamp) < activityBefore;
                });
              }
              if (result?.error) {
                logger.warn("Error fetching recent KYC", {
                  error: result.error,
                });
                return { data: null, error: result.error };
              }
              return result;
            }),
          5000
        ).catch((error) => {
          logger.warn("Timeout or error fetching recent KYC", { error });
          return { data: null, error };
        }),
        // Recent transactions - optimized: use index on timestamp and status
        queryWithTimeout(
          supabase
            .from("transactions")
            .select(
              "type, from_wallet, to_wallet, token_id, amount, price, timestamp"
            )
            .eq("status", "SUCCESS")
            .order("timestamp", { ascending: false })
            .limit(perSourceLimit)
            .then((result: any) => {
              // Apply cursor filter if provided
              if (activityBefore && result?.data) {
                result.data = result.data.filter(
                  (item: any) =>
                    item.timestamp && new Date(item.timestamp) < activityBefore
                );
              }
              if (result?.error) {
                logger.warn("Error fetching recent transactions", {
                  error: result.error,
                });
                return { data: null, error: result.error };
              }
              return result;
            }),
          5000
        ).catch((error) => {
          logger.warn("Timeout or error fetching recent transactions", {
            error,
          });
          return { data: null, error };
        }),
        // Recent marketplace listings - optimized: use index on created_at
        queryWithTimeout(
          supabase
            .from("marketplace_listings")
            .select(
              "listing_id, seller_wallet, token_id, property_name, shares_amount, price_per_share, created_at, status"
            )
            .order("created_at", { ascending: false })
            .limit(perSourceLimit)
            .then((result: any) => {
              // Apply cursor filter if provided
              if (activityBefore && result?.data) {
                result.data = result.data.filter(
                  (item: any) =>
                    item.created_at &&
                    new Date(item.created_at) < activityBefore
                );
              }
              if (result?.error) {
                logger.warn("Error fetching recent listings", {
                  error: result.error,
                });
                return { data: null, error: result.error };
              }
              return result;
            }),
          5000
        ).catch((error) => {
          logger.warn("Timeout or error fetching recent listings", { error });
          return { data: null, error };
        }),
        // Recent rent deposits - optimized: use index on deposited_at
        queryWithTimeout(
          supabase
            .from("rent_deposits")
            .select(
              "id, property_id, property_name, ward_boy_address, net_amount, status, deposited_at, distributed_at"
            )
            .order("deposited_at", { ascending: false })
            .limit(perSourceLimit)
            .then((result: any) => {
              // Apply cursor filter if provided
              if (activityBefore && result?.data) {
                result.data = result.data.filter((item: any) => {
                  const timestamp = item.distributed_at || item.deposited_at;
                  return timestamp && new Date(timestamp) < activityBefore;
                });
              }
              if (result?.error) {
                logger.warn("Error fetching recent rent deposits", {
                  error: result.error,
                });
                return { data: null, error: result.error };
              }
              return result;
            }),
          5000
        ).catch((error) => {
          logger.warn("Timeout or error fetching recent rent deposits", {
            error,
          });
          return { data: null, error };
        }),
        // Recent property status changes - optimized: use index on updated_at
        queryWithTimeout(
          supabase
            .from("properties")
            .select("id, token_id, name, status, updated_at")
            .neq("created_at", "updated_at") // Only get updated properties
            .order("updated_at", { ascending: false })
            .limit(perSourceLimit)
            .then((result: any) => {
              // Apply cursor filter if provided
              if (activityBefore && result?.data) {
                result.data = result.data.filter(
                  (item: any) =>
                    item.updated_at &&
                    new Date(item.updated_at) < activityBefore
                );
              }
              if (result?.error) {
                logger.warn("Error fetching property updates", {
                  error: result.error,
                });
                return { data: null, error: result.error };
              }
              return result;
            }),
          5000
        ).catch((error) => {
          logger.warn("Timeout or error fetching property updates", { error });
          return { data: null, error };
        }),
      ]);

      // Extract data from Promise.allSettled results, handling both fulfilled and rejected promises
      const recentUsers =
        activityQueries[0].status === "fulfilled"
          ? activityQueries[0].value?.data
          : null;
      const recentProperties =
        activityQueries[1].status === "fulfilled"
          ? activityQueries[1].value?.data
          : null;
      const recentKYC =
        activityQueries[2].status === "fulfilled"
          ? activityQueries[2].value?.data
          : null;
      const recentTransactions =
        activityQueries[3].status === "fulfilled"
          ? activityQueries[3].value?.data
          : null;
      const recentListings =
        activityQueries[4].status === "fulfilled"
          ? activityQueries[4].value?.data
          : null;
      const recentRentDeposits =
        activityQueries[5].status === "fulfilled"
          ? activityQueries[5].value?.data
          : null;
      const recentPropertyUpdates =
        activityQueries[6].status === "fulfilled"
          ? activityQueries[6].value?.data
          : null;

      const recentActivity: Activity[] = [];

      // Helper function to validate and format timestamp
      const validateTimestamp = (
        timestamp: string | null | undefined
      ): string | null => {
        if (!timestamp) return null;
        try {
          const date = new Date(timestamp);
          if (isNaN(date.getTime())) return null;
          return timestamp;
        } catch {
          return null;
        }
      };

      // Helper function to safely format wallet address
      const formatWalletAddress = (
        address: string | null | undefined
      ): string => {
        if (!address || typeof address !== "string" || address.length < 10) {
          return "Unknown";
        }
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
      };

      // Add user registration activities
      if (Array.isArray(recentUsers) && recentUsers.length > 0) {
        recentUsers.forEach((user: any) => {
          if (!user || !user.wallet_address) return;

          const timestamp = validateTimestamp(user.created_at);
          if (!timestamp) return;

          try {
            recentActivity.push({
              icon: "👤",
              title: "New User Registered",
              description:
                user.name ||
                user.email ||
                formatWalletAddress(user.wallet_address),
              time: new Date(timestamp).toLocaleString(),
              type: "USER_REGISTRATION",
              link: `/admin/users`,
              metadata: { walletAddress: user.wallet_address },
              timestamp,
            });
          } catch (error) {
            logger.warn("Error processing user activity", { error, user });
          }
        });
      }

      // Add property creation activities
      if (Array.isArray(recentProperties) && recentProperties.length > 0) {
        recentProperties.forEach((prop: any) => {
          if (!prop || prop.token_id === undefined || prop.token_id === null)
            return;

          const timestamp = validateTimestamp(prop.created_at);
          if (!timestamp) return;

          try {
            const tokenId = Number(prop.token_id);
            if (isNaN(tokenId) || tokenId < 0) return;

            recentActivity.push({
              icon: "🏠",
              title: "New Property Created",
              description: prop.name || `Property #${tokenId}`,
              time: new Date(timestamp).toLocaleString(),
              type: "PROPERTY_CREATED",
              link: `/admin/properties/${tokenId}`,
              metadata: { tokenId, propertyId: prop.id },
              timestamp,
            });
          } catch (error) {
            logger.warn("Error processing property activity", { error, prop });
          }
        });
      }

      // Add KYC activities
      if (Array.isArray(recentKYC) && recentKYC.length > 0) {
        recentKYC.forEach((kyc: any) => {
          if (!kyc || !kyc.wallet_address) return;

          const timestamp = validateTimestamp(
            kyc.reviewed_at || kyc.submitted_at
          );
          if (!timestamp) return;

          try {
            const isApproved = kyc.status === "APPROVED";
            const isRejected = kyc.status === "REJECTED";
            const isPending = kyc.status === "PENDING";

            recentActivity.push({
              icon: isApproved ? "✅" : isRejected ? "❌" : "⏳",
              title: isApproved
                ? "KYC Approved"
                : isRejected
                ? "KYC Rejected"
                : "KYC Submitted",
              description:
                kyc.full_name || formatWalletAddress(kyc.wallet_address),
              time: new Date(timestamp).toLocaleString(),
              type: isApproved
                ? "KYC_APPROVED"
                : isRejected
                ? "KYC_REJECTED"
                : "KYC_SUBMITTED",
              link: `/admin/kyc`,
              metadata: {
                walletAddress: kyc.wallet_address,
                status: kyc.status || "PENDING",
                fullName: kyc.full_name || null,
              },
              timestamp,
            });
          } catch (error) {
            logger.warn("Error processing KYC activity", { error, kyc });
          }
        });
      }

      // Add transaction activities
      if (Array.isArray(recentTransactions) && recentTransactions.length > 0) {
        recentTransactions.forEach((tx: any) => {
          if (!tx || !tx.type || !tx.timestamp) return;

          const timestamp = validateTimestamp(tx.timestamp);
          if (!timestamp) return;

          try {
            const typeLabels: Record<string, string> = {
              PURCHASE: "Share Purchase",
              CLAIM: "Reward Claimed",
              RENT_DEPOSIT: "Rent Deposit",
              MINT: "Shares Minted",
              TRANSFER: "Share Transfer",
            };

            const icons: Record<string, string> = {
              PURCHASE: "💰",
              CLAIM: "🎁",
              RENT_DEPOSIT: "💵",
              MINT: "🪙",
              TRANSFER: "↔️",
            };

            const price = Math.max(0, parseFloat(tx.price || "0") || 0);
            const amount = Math.max(0, Number(tx.amount) || 0);
            const tokenId = Number(tx.token_id) || 0;

            if (tokenId <= 0 && tx.type !== "RENT_DEPOSIT") return; // Skip invalid token IDs except for rent deposits

            let description = "";
            if (tx.type === "PURCHASE" || tx.type === "CLAIM") {
              description =
                amount > 0
                  ? `${amount} share${amount !== 1 ? "s" : ""}${
                      price > 0 ? ` - $${price.toFixed(2)}` : ""
                    }`
                  : price > 0
                  ? `$${price.toFixed(2)}`
                  : "Transaction completed";
            } else if (tx.type === "RENT_DEPOSIT") {
              description = price > 0 ? `$${price.toFixed(2)}` : "Rent deposit";
            } else {
              description =
                amount > 0
                  ? `${amount} share${amount !== 1 ? "s" : ""}`
                  : "Transaction completed";
            }

            recentActivity.push({
              icon: icons[tx.type] || "💳",
              title: typeLabels[tx.type] || tx.type,
              description,
              time: new Date(timestamp).toLocaleString(),
              type: "TRANSACTION",
              link: tokenId > 0 ? `/admin/properties/${tokenId}` : undefined,
              metadata: {
                transactionType: tx.type,
                tokenId: tokenId > 0 ? tokenId : null,
                fromWallet: tx.from_wallet || null,
                toWallet: tx.to_wallet || null,
                amount,
                price,
              },
              timestamp,
            });
          } catch (error) {
            logger.warn("Error processing transaction activity", { error, tx });
          }
        });
      }

      // Add marketplace listing activities
      if (Array.isArray(recentListings) && recentListings.length > 0) {
        recentListings.forEach((listing: any) => {
          if (!listing || !listing.created_at) return;

          const timestamp = validateTimestamp(listing.created_at);
          if (!timestamp) return;

          try {
            const pricePerShare = Math.max(
              0,
              parseFloat(listing.price_per_share || "0") || 0
            );
            const sharesAmount = Math.max(
              0,
              Number(listing.shares_amount) || 0
            );
            const totalPrice = pricePerShare * sharesAmount;
            const tokenId = Number(listing.token_id) || 0;

            recentActivity.push({
              icon: listing.status === "SOLD" ? "✅" : "🏪",
              title:
                listing.status === "SOLD"
                  ? "Marketplace Listing Sold"
                  : "New Marketplace Listing",
              description: `${sharesAmount} share${
                sharesAmount !== 1 ? "s" : ""
              } of ${listing.property_name || `Property #${tokenId}`}${
                totalPrice > 0 ? ` - $${totalPrice.toFixed(2)}` : ""
              }`,
              time: new Date(timestamp).toLocaleString(),
              type: "MARKETPLACE_LISTING",
              link: `/marketplace`,
              metadata: {
                listingId: listing.listing_id || null,
                tokenId: tokenId > 0 ? tokenId : null,
                sellerWallet: listing.seller_wallet || null,
                sharesAmount,
                pricePerShare,
                status: listing.status || "ACTIVE",
              },
              timestamp,
            });
          } catch (error) {
            logger.warn("Error processing listing activity", {
              error,
              listing,
            });
          }
        });
      }

      // Add rent deposit activities
      if (Array.isArray(recentRentDeposits) && recentRentDeposits.length > 0) {
        recentRentDeposits.forEach((deposit: any) => {
          if (!deposit) return;

          const timestamp = validateTimestamp(
            deposit.distributed_at || deposit.deposited_at
          );
          if (!timestamp) return;

          try {
            const netAmount = Math.max(
              0,
              parseFloat(deposit.net_amount || "0") || 0
            );
            const isDistributed = deposit.status === "DISTRIBUTED";
            const propertyId = Number(deposit.property_id) || 0;

            recentActivity.push({
              icon: isDistributed ? "💸" : "💵",
              title: isDistributed
                ? "Rent Distributed"
                : "Rent Deposit Received",
              description: `${
                deposit.property_name || `Property #${propertyId}`
              }${netAmount > 0 ? ` - $${netAmount.toFixed(2)}` : ""}`,
              time: new Date(timestamp).toLocaleString(),
              type: "RENT_DEPOSIT",
              link: `/admin/revenue`,
              metadata: {
                propertyId: propertyId > 0 ? propertyId : null,
                propertyName: deposit.property_name || null,
                wardBoyAddress: deposit.ward_boy_address || null,
                netAmount,
                status: deposit.status || "PENDING",
              },
              timestamp,
            });
          } catch (error) {
            logger.warn("Error processing rent deposit activity", {
              error,
              deposit,
            });
          }
        });
      }

      // Add property status change activities
      if (
        Array.isArray(recentPropertyUpdates) &&
        recentPropertyUpdates.length > 0
      ) {
        recentPropertyUpdates.forEach((prop: any) => {
          if (!prop || prop.token_id === undefined || prop.token_id === null)
            return;

          const timestamp = validateTimestamp(prop.updated_at);
          if (!timestamp) return;

          try {
            const tokenId = Number(prop.token_id);
            if (isNaN(tokenId) || tokenId < 0) return;

            recentActivity.push({
              icon:
                prop.status === "ACTIVE"
                  ? "✅"
                  : prop.status === "DELISTED"
                  ? "🚫"
                  : "🏠",
              title: `Property ${prop.status || "Updated"}`,
              description: prop.name || `Property #${tokenId}`,
              time: new Date(timestamp).toLocaleString(),
              type: "PROPERTY_STATUS_CHANGE",
              link: `/admin/properties/${tokenId}`,
              metadata: {
                tokenId,
                propertyId: prop.id || null,
                status: prop.status || "UNKNOWN",
              },
              timestamp,
            });
          } catch (error) {
            logger.warn("Error processing property update activity", {
              error,
              prop,
            });
          }
        });
      }

      // Sort by timestamp (most recent first) and limit to requested amount
      // Filter out any activities with invalid timestamps
      const validActivities = recentActivity.filter((activity) => {
        try {
          const date = new Date(activity.timestamp);
          return !isNaN(date.getTime());
        } catch {
          return false;
        }
      });

      validActivities.sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      // Apply pagination
      const paginatedActivities = validActivities.slice(0, activityLimit);
      const hasMore = validActivities.length > activityLimit;
      const nextCursor =
        paginatedActivities.length > 0
          ? paginatedActivities[paginatedActivities.length - 1].timestamp
          : null;

      return NextResponse.json(
        {
          stats: {
            totalUsers: totalUsers || 0,
            totalProperties: totalProperties || 0,
            pendingKYC: pendingKYC || 0,
            approvedKYC: approvedKYC || 0,
            activeListings: activeListings || 0,
            totalInvestment: totalInvestment.toFixed(2),
          },
          recentActivity: paginatedActivities,
          pagination: {
            hasMore,
            nextCursor,
            limit: activityLimit,
            total: validActivities.length,
          },
        },
        {
          headers: {
            ...getNoCacheHeaders(),
            // Add cache headers for stats (but not activities)
            "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
          },
        }
      );
    } catch (error: unknown) {
      logger.error("Error fetching admin stats", error);
      const sanitizedError = sanitizeError(error);
      return createErrorResponse(
        "Failed to fetch stats",
        500,
        sanitizedError,
        "INTERNAL_ERROR"
      );
    }
  });
}
