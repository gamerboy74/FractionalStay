import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase";
import { DYNAMIC_ROUTE_CONFIG, getNoCacheHeaders } from "@/lib/api-utils";
import { logger } from "@/lib/logger.enhanced";
import { rateLimit } from "@/lib/rate-limit";
import { sanitizeError, createErrorResponse } from "@/lib/api-errors";
import { withRole, UserRole } from "@/lib/auth-middleware";
import { createPublicClient, http, formatUnits } from "viem";
import { arbitrumSepolia } from "viem/chains";
import { CONTRACTS, REVENUE_SPLITTER_ABI, MARKETPLACE_ABI, PROPERTY_SHARE_1155_ABI } from "@/lib/contracts";

const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(process.env.NEXT_PUBLIC_RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc"),
});

// Disable Next.js caching - admin analytics are dynamic
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic;
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate;
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache;

function calculateDateRange(timeRange: string, startDate?: string, endDate?: string) {
  const end = endDate ? new Date(endDate) : new Date();
  end.setHours(23, 59, 59, 999);
  
  let start: Date;
  
  if (startDate) {
    start = new Date(startDate);
  } else {
    start = new Date();
    switch (timeRange) {
      case '7d':
        start.setDate(end.getDate() - 7);
        break;
      case '30d':
        start.setDate(end.getDate() - 30);
        break;
      case '90d':
        start.setDate(end.getDate() - 90);
        break;
      case '1y':
        start.setFullYear(end.getFullYear() - 1);
        break;
      case 'all':
        start = new Date('2020-01-01T00:00:00.000Z');
        break;
      default:
        start.setDate(end.getDate() - 30);
    }
  }
  
  start.setHours(0, 0, 0, 0);
  return { startDate: start, endDate: end };
}

export async function GET(request: NextRequest) {
  return withRole(request, 'ADMIN', async (walletAddress, role) => {
    try {
      // Rate limiting - use wallet address for authenticated users (higher limits)
      const rateLimitResult = await rateLimit(request, { 
        routeType: 'ADMIN',
        walletAddress: walletAddress // Pass wallet address for higher limits
      });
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

      const supabase = createClient();
      if (!supabase) {
        return createErrorResponse("Database connection failed", 500, undefined, "CONFIG_ERROR");
      }

      // Get query parameters
      const { searchParams } = new URL(request.url);
      const timeRange = searchParams.get('timeRange') || '30d';
      const startDateParam = searchParams.get('startDate');
      const endDateParam = searchParams.get('endDate');

      const { startDate, endDate } = calculateDateRange(
        timeRange,
        startDateParam || undefined,
        endDateParam || undefined
      );

      const startDateISO = startDate.toISOString();
      const endDateISO = endDate.toISOString();

      // Parallelize all database queries for better performance
      const [
        { data: payoutEvents },
        { data: purchaseEvents },
        { data: revenueTransactions },
        { data: users },
        { data: portfolios },
        { data: allTransactions },
      ] = await Promise.all([
        // Fetch actual platform fees from blockchain events (PayoutTriggered)
        supabase
          .from('blockchain_events')
          .select('args, processed_at')
          .eq('event_name', 'PayoutTriggered')
          .eq('contract_address', CONTRACTS.RevenueSplitter.toLowerCase())
          .gte('processed_at', startDateISO)
          .lte('processed_at', endDateISO),
        
        // Fetch marketplace purchase events to calculate marketplace fees
        supabase
          .from('blockchain_events')
          .select('args, processed_at')
          .eq('event_name', 'PurchaseExecuted')
          .eq('contract_address', CONTRACTS.Marketplace.toLowerCase())
          .gte('processed_at', startDateISO)
          .lte('processed_at', endDateISO),
        
        // Fetch revenue data (transactions with PURCHASE or RENT_DEPOSIT type)
        supabase
          .from('transactions')
          .select('price, timestamp, type')
          .in('type', ['PURCHASE', 'RENT_DEPOSIT'])
          .gte('timestamp', startDateISO)
          .lte('timestamp', endDateISO)
          .eq('status', 'SUCCESS'),
        
        // Fetch user growth data
        supabase
          .from('users')
          .select('created_at')
          .gte('created_at', startDateISO)
          .lte('created_at', endDateISO)
          .order('created_at', { ascending: true }),
        
        // Fetch property performance data
        supabase
          .from('user_portfolios')
          .select('token_id, total_invested, shares_owned'),
        
        // Fetch transaction volume by type
        supabase
          .from('transactions')
          .select('type, timestamp, price')
          .gte('timestamp', startDateISO)
          .lte('timestamp', endDateISO)
          .eq('status', 'SUCCESS'),
      ]);

      // Process actual platform fees from PayoutTriggered events
      const platformFeesByDate: Record<string, number> = {};
      let totalPlatformFees = 0;

      if (payoutEvents) {
        payoutEvents.forEach((event: any) => {
          const date = new Date(event.processed_at).toISOString().split('T')[0];
          // Platform fee is stored in args.platformFee as a string (wei, 6 decimals for USDC)
          const platformFeeWei = BigInt(event.args?.platformFee || '0');
          const platformFee = parseFloat(formatUnits(platformFeeWei, 6));
          
          platformFeesByDate[date] = (platformFeesByDate[date] || 0) + platformFee;
          totalPlatformFees += platformFee;
        });
      }

      // Process marketplace fees from PurchaseExecuted events
      const marketplaceFeesByDate: Record<string, number> = {};
      let totalMarketplaceFees = 0;
      let totalMarketplaceVolume = 0;

      // Read marketplace fee rate from contract
      let marketplaceFeeBps = 250; // Default 2.5%
      try {
        const feeBps = await publicClient.readContract({
          address: CONTRACTS.Marketplace,
          abi: MARKETPLACE_ABI,
          functionName: 'marketplaceFeeBps',
        }) as bigint;
        marketplaceFeeBps = Number(feeBps);
      } catch (error) {
        logger.warn('Failed to read marketplace fee from contract', { error: error instanceof Error ? error.message : String(error) });
      }

      if (purchaseEvents) {
        purchaseEvents.forEach((event: any) => {
          const date = new Date(event.processed_at).toISOString().split('T')[0];
          // totalPrice is stored in args.totalPrice as a string (wei, 6 decimals for USDC)
          const totalPriceWei = BigInt(event.args?.totalPrice || '0');
          const totalPrice = parseFloat(formatUnits(totalPriceWei, 6));
          
          // Calculate marketplace fee (basis points)
          const marketplaceFee = (totalPrice * marketplaceFeeBps) / 10000;
          
          marketplaceFeesByDate[date] = (marketplaceFeesByDate[date] || 0) + marketplaceFee;
          totalMarketplaceFees += marketplaceFee;
          totalMarketplaceVolume += totalPrice;
        });
      }

      // Process revenue data - group by date
      const revenueByDate: Record<string, { total: number; platformFees: number; marketplaceFees: number; net: number }> = {};
      let totalRevenue = 0;

      if (revenueTransactions) {
        revenueTransactions.forEach((tx: any) => {
          const date = new Date(tx.timestamp).toISOString().split('T')[0];
          const price = parseFloat(tx.price || '0');
          
          if (!revenueByDate[date]) {
            revenueByDate[date] = { total: 0, platformFees: 0, marketplaceFees: 0, net: 0 };
          }
          
          revenueByDate[date].total += price;
          totalRevenue += price;
        });
      }

      // Merge platform fees and marketplace fees into revenue data
      Object.keys(platformFeesByDate).forEach((date) => {
        if (!revenueByDate[date]) {
          revenueByDate[date] = { total: 0, platformFees: 0, marketplaceFees: 0, net: 0 };
        }
        revenueByDate[date].platformFees += platformFeesByDate[date];
      });

      // Store marketplace volume by date for proper aggregation
      const marketplaceVolumeByDate: Record<string, number> = {};
      if (purchaseEvents) {
        purchaseEvents.forEach((event: any) => {
          const date = new Date(event.processed_at).toISOString().split('T')[0];
          const totalPriceWei = BigInt(event.args?.totalPrice || '0');
          const totalPrice = parseFloat(formatUnits(totalPriceWei, 6));
          marketplaceVolumeByDate[date] = (marketplaceVolumeByDate[date] || 0) + totalPrice;
        });
      }

      Object.keys(marketplaceFeesByDate).forEach((date) => {
        if (!revenueByDate[date]) {
          revenueByDate[date] = { total: 0, platformFees: 0, marketplaceFees: 0, net: 0 };
        }
        revenueByDate[date].marketplaceFees += marketplaceFeesByDate[date];
        revenueByDate[date].total += marketplaceVolumeByDate[date] || 0;
      });

      // Calculate net revenue (total - all fees)
      Object.keys(revenueByDate).forEach((date) => {
        revenueByDate[date].net = revenueByDate[date].total - revenueByDate[date].platformFees - revenueByDate[date].marketplaceFees;
      });

      // Process user growth - group by date
      const userGrowthByDate: Record<string, number> = {};
      
      // Get total users before start date for cumulative calculation
      const { count: usersBeforeStart } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true })
        .lt('created_at', startDateISO);
      
      const initialCumulative = usersBeforeStart || 0;

      if (users) {
        users.forEach((user: any) => {
          const date = new Date(user.created_at).toISOString().split('T')[0];
          userGrowthByDate[date] = (userGrowthByDate[date] || 0) + 1;
        });
      }

      // Process property performance
      const propertyPerformance: Array<{
        tokenId: number;
        propertyName: string;
        totalInvested: number;
        sharesOwned: number;
      }> = [];

      if (portfolios) {
        // Get property names
        const tokenIds = [...new Set(portfolios.map((p: any) => p.token_id))];
        const { data: properties } = await supabase
          .from('properties')
          .select('token_id, name')
          .in('token_id', tokenIds);

        const propertyMap = new Map(
          (properties || []).map((p: any) => [p.token_id, p.name])
        );

        // Aggregate by property
        const propertyMapData = new Map<number, { totalInvested: number; sharesOwned: number }>();
        
        portfolios.forEach((portfolio: any) => {
          const tokenId = portfolio.token_id;
          const invested = parseFloat(portfolio.total_invested || '0');
          const shares = parseInt(portfolio.shares_owned || '0', 10);

          if (!propertyMapData.has(tokenId)) {
            propertyMapData.set(tokenId, { totalInvested: 0, sharesOwned: 0 });
          }

          const existing = propertyMapData.get(tokenId)!;
          existing.totalInvested += invested;
          existing.sharesOwned += shares;
        });

        // Convert to array and sort by total invested
        propertyMapData.forEach((data, tokenId) => {
          propertyPerformance.push({
            tokenId,
            propertyName: propertyMap.get(tokenId) || `Property #${tokenId}`,
            totalInvested: data.totalInvested,
            sharesOwned: data.sharesOwned,
          });
        });

        propertyPerformance.sort((a, b) => b.totalInvested - a.totalInvested);
      }

      // Process transaction volume by type
      const transactionVolumeByDate: Record<string, Record<string, { count: number; value: number }>> = {};
      const transactionTypes = ['PURCHASE', 'TRANSFER', 'CLAIM', 'RENT_DEPOSIT', 'MINT'];

      if (allTransactions) {
        allTransactions.forEach((tx: any) => {
          const date = new Date(tx.timestamp).toISOString().split('T')[0];
          const type = tx.type || 'UNKNOWN';
          const price = parseFloat(tx.price || '0');

          if (!transactionVolumeByDate[date]) {
            transactionVolumeByDate[date] = {};
          }

          if (!transactionVolumeByDate[date][type]) {
            transactionVolumeByDate[date][type] = { count: 0, value: 0 };
          }

          transactionVolumeByDate[date][type].count += 1;
          transactionVolumeByDate[date][type].value += price;
        });
      }

      // Calculate summary metrics
      const newUsersThisPeriod = users?.length || 0;
      const totalTransactions = allTransactions?.length || 0;
      const avgTransactionValue = totalTransactions > 0 
        ? totalRevenue / totalTransactions 
        : 0;

      // Get active properties count
      const { count: activeProperties } = await supabase
        .from('properties')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'ACTIVE');

      // Read contract information
      let contractInfo: any = {};
      try {
        // Read RevenueSplitter contract info
        const [revenueOwner, revenuePlatformFeeBps, revenueFeeRecipient] = await Promise.all([
          publicClient.readContract({
            address: CONTRACTS.RevenueSplitter,
            abi: REVENUE_SPLITTER_ABI,
            functionName: 'owner',
          }).catch(() => null),
          publicClient.readContract({
            address: CONTRACTS.RevenueSplitter,
            abi: REVENUE_SPLITTER_ABI,
            functionName: 'platformFeeBps',
          }).catch(() => null),
          publicClient.readContract({
            address: CONTRACTS.RevenueSplitter,
            abi: REVENUE_SPLITTER_ABI,
            functionName: 'feeRecipient' as any,
          }).catch(() => null),
        ]);

        // Read Marketplace contract info
        const [marketplaceOwner, marketplaceFeeRecipient] = await Promise.all([
          publicClient.readContract({
            address: CONTRACTS.Marketplace,
            abi: MARKETPLACE_ABI,
            functionName: 'owner',
          }).catch(() => null),
          publicClient.readContract({
            address: CONTRACTS.Marketplace,
            abi: MARKETPLACE_ABI,
            functionName: 'feeRecipient',
          }).catch(() => null),
        ]);

        // Read PropertyShare1155 owner
        const propertyTokenOwner = await publicClient.readContract({
          address: CONTRACTS.PropertyShare1155,
          abi: PROPERTY_SHARE_1155_ABI,
          functionName: 'owner',
        }).catch(() => null);

        contractInfo = {
          contracts: {
            PropertyShare1155: {
              address: CONTRACTS.PropertyShare1155,
              owner: propertyTokenOwner as string || 'Unknown',
            },
            RevenueSplitter: {
              address: CONTRACTS.RevenueSplitter,
              owner: revenueOwner as string || 'Unknown',
              platformFeeBps: revenuePlatformFeeBps ? Number(revenuePlatformFeeBps) : null,
              platformFeePercent: revenuePlatformFeeBps ? (Number(revenuePlatformFeeBps) / 100).toFixed(2) : null,
              feeRecipient: revenueFeeRecipient as string || 'Unknown',
            },
            Marketplace: {
              address: CONTRACTS.Marketplace,
              owner: marketplaceOwner as string || 'Unknown',
              marketplaceFeeBps: marketplaceFeeBps,
              marketplaceFeePercent: (marketplaceFeeBps / 100).toFixed(2),
              feeRecipient: marketplaceFeeRecipient as string || 'Unknown',
            },
            USDC: {
              address: CONTRACTS.USDC,
            },
            Governance: {
              address: CONTRACTS.Governance,
            },
            UserRegistry: {
              address: CONTRACTS.UserRegistry,
            },
          },
        };
      } catch (error) {
        logger.warn('Failed to read contract information', { error: error instanceof Error ? error.message : String(error) });
        contractInfo = {
          contracts: {
            PropertyShare1155: { address: CONTRACTS.PropertyShare1155 },
            RevenueSplitter: { address: CONTRACTS.RevenueSplitter },
            Marketplace: { address: CONTRACTS.Marketplace },
            USDC: { address: CONTRACTS.USDC },
          },
        };
      }

      return NextResponse.json(
        {
          summary: {
            totalRevenue: totalRevenue.toFixed(2),
            revenueThisPeriod: totalRevenue.toFixed(2),
            platformFees: totalPlatformFees.toFixed(2),
            marketplaceFees: totalMarketplaceFees.toFixed(2),
            netRevenue: (totalRevenue - totalPlatformFees - totalMarketplaceFees).toFixed(2),
            newUsersThisPeriod,
            activeProperties: activeProperties || 0,
            totalTransactions,
            avgTransactionValue: avgTransactionValue.toFixed(2),
          },
          contractInfo,
          revenue: Object.entries(revenueByDate)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, data]) => ({
              date,
              total: data.total,
              platformFees: data.platformFees,
              marketplaceFees: data.marketplaceFees,
              net: data.net,
            })),
          userGrowth: Object.entries(userGrowthByDate)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, count], index, arr) => {
              const cumulative = initialCumulative + arr
                .slice(0, index + 1)
                .reduce((sum, [, c]) => sum + c, 0);
              return {
                date,
                newUsers: count,
                cumulative,
              };
            }),
          propertyPerformance: propertyPerformance.slice(0, 10), // Top 10
          transactionVolume: Object.entries(transactionVolumeByDate)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, types]) => ({
              date,
              ...transactionTypes.reduce((acc, type) => {
                acc[type] = types[type] || { count: 0, value: 0 };
                return acc;
              }, {} as Record<string, { count: number; value: number }>),
            })),
        },
        {
          headers: getNoCacheHeaders(),
        }
      );
    } catch (error: unknown) {
      logger.error("Error fetching admin analytics", error instanceof Error ? error : new Error(String(error)));
      const sanitizedError = sanitizeError(error);
      return createErrorResponse(
        "Failed to fetch analytics",
        500,
        sanitizedError,
        "INTERNAL_ERROR"
      );
    }
  });
}

