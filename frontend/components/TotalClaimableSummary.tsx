"use client";

import React from "react";
import { useAccount } from "wagmi";
import { useBatchClaimable } from "@/hooks/contracts/useBatchClaimable";
import { useBatchTotalClaimed } from "@/hooks/contracts/useBatchTotalClaimed";

interface TotalClaimableSummaryProps {
  tokenIds: number[];
}

export function TotalClaimableSummary({
  tokenIds,
}: TotalClaimableSummaryProps) {
  const { address } = useAccount();

  // Use React Query hooks with multicall batching
  const { data: claimableData = [], isLoading: isLoadingClaimable } =
    useBatchClaimable(tokenIds);

  const { data: totalClaimed = 0, isLoading: isLoadingClaimed } =
    useBatchTotalClaimed(tokenIds);

  // Calculate totals from batched data
  const totalClaimable = React.useMemo(
    () => claimableData.reduce((sum, item) => sum + item.claimable, 0),
    [claimableData]
  );

  const isLoading = isLoadingClaimable || isLoadingClaimed;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 animate-pulse">
          <div className="h-4 bg-green-200 dark:bg-green-800 rounded w-1/2 mb-2"></div>
          <div className="h-8 bg-green-200 dark:bg-green-800 rounded w-3/4"></div>
        </div>
        <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 animate-pulse">
          <div className="h-4 bg-purple-200 dark:bg-purple-800 rounded w-1/2 mb-2"></div>
          <div className="h-8 bg-purple-200 dark:bg-purple-800 rounded w-3/4"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
      {/* Total Claimable */}
      <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-green-800 dark:text-green-300">
            Total Claimable Now
          </h3>
          <svg
            className="w-5 h-5 text-green-600 dark:text-green-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <div className="text-3xl font-bold text-green-700 dark:text-green-300">
          ${totalClaimable.toFixed(2)}
        </div>
        <p className="text-xs text-green-600 dark:text-green-400 mt-1">
          Across {tokenIds.length}{" "}
          {tokenIds.length === 1 ? "property" : "properties"}
        </p>
      </div>

      {/* Total Claimed */}
      <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-purple-800 dark:text-purple-300">
            Total Claimed Rewards
          </h3>
          <svg
            className="w-5 h-5 text-purple-600 dark:text-purple-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <div className="text-3xl font-bold text-purple-700 dark:text-purple-300">
          ${totalClaimed.toFixed(2)}
        </div>
        <p className="text-xs text-purple-600 dark:text-purple-400 mt-1">
          USDC claimed from all properties
        </p>
      </div>
    </div>
  );
}
