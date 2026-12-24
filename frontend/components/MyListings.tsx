"use client";

import {
  useAccount,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import {
  CONTRACTS,
  MARKETPLACE_ABI,
  OLD_MARKETPLACE_ADDRESS,
} from "@/lib/contracts";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useMarketplaceListings,
  type MarketplaceListing,
  MarketplaceListingsResponse,
} from "@/hooks/api/useMarketplaceListings";
import { queryKeys } from "@/lib/queryClient";
import { logger } from "@/lib/logger";
import { useToast } from "@/contexts/ToastContext";
import { Modal } from "@/components/ui/Modal";
import {
  Store,
  MapPin,
  TrendingUp,
  Calendar,
  DollarSign,
  Package,
  X,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Clock,
  Database,
} from "lucide-react";

interface MyListingsProps {
  onUpdate?: () => void;
}

// Use the type from the hook
type Listing = MarketplaceListing;

type CancellationStatus =
  | "idle"
  | "signing"
  | "pending"
  | "confirmed"
  | "updating_db"
  | "completed"
  | "error"
  | "rejected";

interface CancellationState {
  status: CancellationStatus;
  txHash?: string;
  error?: string;
}

export function MyListings({ onUpdate }: MyListingsProps) {
  const { address } = useAccount();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [selectedListingId, setSelectedListingId] = useState<number | null>(
    null
  );
  const [cancellationStates, setCancellationStates] = useState<
    Map<number, CancellationState>
  >(new Map());
  const [isProcessing, setIsProcessing] = useState(false); // Prevent multiple calls
  const processingRef = useRef<number | null>(null); // Track which listing is being processed
  const inFlightListingsRef = useRef<Set<number>>(new Set()); // Per-listing in-flight lock
  const {
    writeContract,
    data: hash,
    isPending,
    error: writeError,
    reset: resetWriteContract,
  } = useWriteContract();
  const {
    isLoading: isConfirming,
    isSuccess,
    isError: isTxError,
    error: txError,
  } = useWaitForTransactionReceipt({ hash });

  // Helper to clear all locks for a listing
  const clearLocks = useCallback((listingId: number) => {
    processingRef.current = null;
    inFlightListingsRef.current.delete(listingId);
    setIsProcessing(false);
  }, []);

  // Helper to set locks for a listing
  const setLocks = useCallback((listingId: number) => {
    processingRef.current = listingId;
    inFlightListingsRef.current.add(listingId);
    setIsProcessing(true);
  }, []);

  // Use React Query hook for listings with infinite scrolling
  const {
    data: listingsData,
    isLoading: loading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useMarketplaceListings();

  // Flatten all pages and filter to only user's listings - memoized
  const myListings = useMemo(() => {
    if (!address || !listingsData?.pages) return [];
    const allListings = listingsData.pages.flatMap((page) => (page as MarketplaceListingsResponse).listings || []);
    return allListings.filter(
      (listing: Listing) =>
        listing.sellerWallet.toLowerCase() === address.toLowerCase()
    );
  }, [address, listingsData?.pages]);

  // Handle writeContract errors (user rejection at wallet level)
  useEffect(() => {
    if (writeError && selectedListingId) {
      const errorMessage = writeError?.message || "Transaction failed";
      const errorString = String(errorMessage).toLowerCase();
      const isRejected =
        errorString.includes("rejected") ||
        errorString.includes("user rejected") ||
        errorString.includes("user denied") ||
        errorString.includes("user cancelled") ||
        errorString.includes("user canceled") ||
        errorString.includes("action rejected") ||
        errorString.includes("user declined") ||
        errorString.includes("rejected transaction") ||
        errorString.includes("user rejected transaction");

      logger.warn("Write contract error (user rejection)", {
        error: errorMessage,
        listingId: selectedListingId,
      });

      // Clear all locks
      clearLocks(selectedListingId);

      setCancellationStates((prev) => {
        const newMap = new Map(prev);
        newMap.set(selectedListingId, {
          status: "rejected",
          error: "Transaction rejected by user",
        });
        return newMap;
      });

      addToast("warning", "Transaction cancelled by user");

      // Reset writeContract state
      resetWriteContract();

      // Clear state after showing rejection (1.5 seconds)
      setTimeout(() => {
        setCancellationStates((prev) => {
          const newMap = new Map(prev);
          newMap.delete(selectedListingId);
          return newMap;
        });
        setSelectedListingId(null);
      }, 1500);
    }
  }, [writeError, selectedListingId, addToast, resetWriteContract, clearLocks]);

  // Update cancellation state based on transaction status
  useEffect(() => {
    if (!selectedListingId) return;

    if (isPending) {
      setCancellationStates((prev) =>
        new Map(prev).set(selectedListingId, { status: "signing" })
      );
    } else if (isConfirming) {
      setCancellationStates((prev) =>
        new Map(prev).set(selectedListingId, {
          status: "pending",
          txHash: hash,
        })
      );
    } else if (isTxError) {
      // Check if user rejected the transaction
      const errorMessage = txError?.message || "Transaction failed";
      const errorString = String(errorMessage).toLowerCase();
      const isRejected =
        errorString.includes("rejected") ||
        errorString.includes("user rejected") ||
        errorString.includes("user denied") ||
        errorString.includes("user cancelled") ||
        errorString.includes("user canceled") ||
        errorString.includes("action rejected") ||
        errorString.includes("user declined");

      setCancellationStates((prev) =>
        new Map(prev).set(selectedListingId, {
          status: isRejected ? "rejected" : "error",
          error: errorMessage,
        })
      );

      // Clear all locks
      clearLocks(selectedListingId);

      if (isRejected) {
        addToast("warning", "Transaction cancelled by user");
        // Clear state after showing rejection in dialog (1.5 seconds)
        setTimeout(() => {
          setCancellationStates((prev) => {
            const newMap = new Map(prev);
            newMap.delete(selectedListingId);
            return newMap;
          });
          setSelectedListingId(null);
        }, 1500);
      } else {
        addToast("error", `Failed to cancel listing: ${errorMessage}`);
        // Clear state after showing error
        setTimeout(() => {
          setCancellationStates((prev) => {
            const newMap = new Map(prev);
            newMap.delete(selectedListingId);
            return newMap;
          });
          setSelectedListingId(null);
        }, 2000);
      }
    } else if (isSuccess) {
      setCancellationStates((prev) =>
        new Map(prev).set(selectedListingId, {
          status: "confirmed",
          txHash: hash,
        })
      );
    }
  }, [
    isPending,
    isConfirming,
    isSuccess,
    isTxError,
    selectedListingId,
    hash,
    txError,
    addToast,
  ]);

  // Handle database update after confirmation
  useEffect(() => {
    if (isSuccess && selectedListingId) {
      const updateDatabase = async () => {
        // Update to updating_db status
        setCancellationStates((prev) =>
          new Map(prev).set(selectedListingId, {
            status: "updating_db",
            txHash: hash,
          })
        );

        try {
          logger.info("Updating cancelled listing in database", {
            listingId: selectedListingId,
          });

          const response = await fetch("/api/marketplace/cancel", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ listingId: String(selectedListingId) }),
          });

          if (!response.ok) {
            const errorData = await response
              .json()
              .catch(() => ({ error: "Unknown error" }));
            logger.error("Failed to update cancelled listing in database", {
              status: response.status,
              error: errorData,
              listingId: selectedListingId,
            });
            setCancellationStates((prev) =>
              new Map(prev).set(selectedListingId, {
                status: "error",
                txHash: hash,
                error: "Database update failed",
              })
            );
            addToast(
              "warning",
              "Listing cancelled on blockchain, but database update failed."
            );
          } else {
            const data = await response.json();
            logger.info("Listing cancelled in database successfully", {
              listingId: selectedListingId,
              data,
            });
            setCancellationStates((prev) =>
              new Map(prev).set(selectedListingId, {
                status: "completed",
                txHash: hash,
              })
            );
            addToast("success", "Listing cancelled successfully!");

            // Clear state after a delay
            setTimeout(() => {
              setCancellationStates((prev) => {
                const newMap = new Map(prev);
                newMap.delete(selectedListingId);
                return newMap;
              });
            }, 3000);
          }
        } catch (error) {
          logger.error("Error updating cancelled listing in database", error, {
            listingId: selectedListingId,
          });
          setCancellationStates((prev) =>
            new Map(prev).set(selectedListingId, {
              status: "error",
              txHash: hash,
              error: "Database update failed",
            })
          );
          addToast(
            "error",
            "Failed to update database. Please refresh the page."
          );
        }

        // Invalidate and refetch listings using React Query
        queryClient.invalidateQueries({
          queryKey: queryKeys.listings(),
        });
        // Invalidate portfolio query to update property card balance on dashboard
        if (address) {
          queryClient.invalidateQueries({ queryKey: queryKeys.portfolio(address) });
          // Find the listing to get tokenId for portfolioStats invalidation
          const cancelledListing = myListings.find(
            (listing) => listing.listingId === selectedListingId
          );
          if (cancelledListing?.tokenId) {
            queryClient.invalidateQueries({
              queryKey: queryKeys.portfolioStats(address, cancelledListing.tokenId),
            });
          }
        }
        refetch();
        // Clear all locks
        clearLocks(selectedListingId);
        setSelectedListingId(null);
        onUpdate?.();
      };

      // Wait a bit for transaction to be fully processed
      setTimeout(updateDatabase, 2000);
    }
  }, [
    isSuccess,
    selectedListingId,
    hash,
    queryClient,
    refetch,
    onUpdate,
    addToast,
  ]);

  const handleCancelListing = useCallback(
    async (listingId: number, listingCreatedAt?: string) => {
      if (!address) return;

      // CRITICAL: Check in-flight lock FIRST (synchronous check)
      if (inFlightListingsRef.current.has(listingId)) {
        logger.warn("Listing already in-flight (lock check)", { listingId });
        return;
      }

      // Check processing ref
      if (processingRef.current !== null) {
        logger.warn("Cancellation already in progress (ref check)", {
          listingId,
          processingRef: processingRef.current,
        });
        return;
      }

      // Check state
      if (isProcessing || isPending || isConfirming) {
        logger.warn("Cancellation already in progress (state check)", {
          listingId,
          isProcessing,
          isPending,
          isConfirming,
        });
        return;
      }

      // Check if this listing is already being cancelled
      const existingState = cancellationStates.get(listingId);
      if (
        existingState &&
        existingState.status !== "idle" &&
        existingState.status !== "completed" &&
        existingState.status !== "rejected" &&
        existingState.status !== "error"
      ) {
        logger.warn("Listing cancellation already in progress", {
          listingId,
          status: existingState.status,
        });
        return;
      }

      // Reset any previous errors
      if (writeError) {
        resetWriteContract();
      }

      // Set locks IMMEDIATELY (synchronous) before any async operations
      setLocks(listingId);
      setSelectedListingId(listingId);

      // Initialize state as signing
      setCancellationStates((prev) =>
        new Map(prev).set(listingId, { status: "signing" })
      );

      try {
        // Determine which contract to use based on listing creation date
        // Old contract was deployed before Nov 24, 2025
        // New contract deployed on Nov 24, 2025
        const oldContractCutoffDate = new Date("2025-11-24T00:00:00Z");
        const listingDate = listingCreatedAt
          ? new Date(listingCreatedAt)
          : new Date();
        const useOldContract = listingDate < oldContractCutoffDate;

        const contractAddress = useOldContract
          ? OLD_MARKETPLACE_ADDRESS
          : CONTRACTS.Marketplace;

        // AWAIT writeContract to catch immediate throws (user rejection throws immediately)
        await writeContract({
          address: contractAddress,
          abi: MARKETPLACE_ABI,
          functionName: "cancelListing",
          args: [BigInt(listingId)],
        });

        // If we get here, transaction was submitted successfully
        // The useEffect hooks will handle the response
      } catch (error: any) {
        // User rejection often throws immediately here
        logger.error("Error cancelling listing (immediate throw)", error);

        // Clear all locks
        clearLocks(listingId);

        const errorMessage = error?.message || "Transaction failed";
        const errorString = String(errorMessage).toLowerCase();
        const isRejected =
          errorString.includes("rejected") ||
          errorString.includes("user rejected") ||
          errorString.includes("user denied") ||
          errorString.includes("user cancelled") ||
          errorString.includes("user canceled") ||
          errorString.includes("action rejected") ||
          errorString.includes("user declined");

        if (isRejected) {
          setCancellationStates((prev) => {
            const newMap = new Map(prev);
            newMap.set(listingId, {
              status: "rejected",
              error: "Transaction rejected by user",
            });
            return newMap;
          });
          addToast("warning", "Transaction cancelled by user");

          // Clear state after showing rejection
          setTimeout(() => {
            setCancellationStates((prev) => {
              const newMap = new Map(prev);
              newMap.delete(listingId);
              return newMap;
            });
            setSelectedListingId(null);
          }, 1500);
        } else {
          setCancellationStates((prev) => {
            const newMap = new Map(prev);
            newMap.delete(listingId);
            return newMap;
          });
          setSelectedListingId(null);
          resetWriteContract();
          addToast(
            "error",
            "Failed to initiate cancellation. Please try again."
          );
        }
      }
    },
    [
      address,
      isProcessing,
      isPending,
      isConfirming,
      writeError,
      cancellationStates,
      writeContract,
      resetWriteContract,
      addToast,
      setLocks,
      clearLocks,
    ]
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-200 border-t-purple-600 mb-4"></div>
        <p className="text-gray-600 text-base font-medium">
          Loading your listings...
        </p>
      </div>
    );
  }

  if (myListings.length === 0) {
    return (
      <div className="relative overflow-hidden bg-gradient-to-br from-purple-50 to-indigo-50 dark:from-purple-900/20 dark:to-indigo-900/20 rounded-2xl border-2 border-purple-200 dark:border-purple-800 p-12">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZGVmcz48cGF0dGVybiBpZD0iZ3JpZCIgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIj48cGF0aCBkPSJNIDQwIDAgTCAwIDAgMCA0MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJyZ2JhKDEyOCwgOTAsIDIxMywgMC4xKSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-30"></div>

        <div className="relative text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-500 shadow-lg mb-6">
            <Store className="w-10 h-10 text-white" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
            No Active Listings
          </h3>
          <p className="text-base text-gray-600 dark:text-gray-400 max-w-md mx-auto">
            You haven't listed any shares for sale yet. List your shares from
            your portfolio to start selling!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      {myListings.map((listing) => {
        const pricePerShare =
          typeof listing.pricePerShare === "number"
            ? listing.pricePerShare
            : parseFloat(String(listing.pricePerShare));
        const totalPrice =
          typeof listing.totalPrice === "number"
            ? listing.totalPrice
            : parseFloat(String(listing.totalPrice));
        const isThisListing = selectedListingId === listing.listingId;
        const listingStatus = listing.status || "ACTIVE";
        const cancellationState = cancellationStates.get(listing.listingId);
        const isCancelling =
          cancellationState &&
          cancellationState.status !== "idle" &&
          cancellationState.status !== "completed" &&
          cancellationState.status !== "rejected" &&
          cancellationState.status !== "error";
        const showDialog =
          cancellationState &&
          cancellationState.status !== "idle" &&
          (cancellationState.status === "completed" ||
            cancellationState.status === "rejected" ||
            cancellationState.status === "error" ||
            isCancelling);
        const isCancelled =
          listingStatus === "DELISTED" || listingStatus === "CANCELLED";

        // Check if this is an old listing (from old contract)
        const oldContractCutoffDate = new Date("2025-11-24T00:00:00Z");
        const listingDate = new Date(listing.createdAt);
        const isOldListing = listingDate < oldContractCutoffDate;

        // Event Status Timeline Component for Dialog
        const EventStatusTimeline = () => {
          if (!cancellationState) return null;

          const events = [
            {
              key: "signing",
              label: "Signing Transaction",
              icon: Loader2,
              status:
                cancellationState.status === "signing"
                  ? "active"
                  : [
                      "pending",
                      "confirmed",
                      "updating_db",
                      "completed",
                    ].includes(cancellationState.status)
                  ? "completed"
                  : cancellationState.status === "rejected"
                  ? "cancelled"
                  : "pending",
            },
            {
              key: "pending",
              label: "Transaction Pending",
              icon: Clock,
              status:
                cancellationState.status === "pending"
                  ? "active"
                  : ["confirmed", "updating_db", "completed"].includes(
                      cancellationState.status
                    )
                  ? "completed"
                  : cancellationState.status === "signing"
                  ? "pending"
                  : cancellationState.status === "rejected"
                  ? "cancelled"
                  : "pending",
            },
            {
              key: "confirmed",
              label: "Transaction Confirmed",
              icon: CheckCircle2,
              status:
                cancellationState.status === "confirmed"
                  ? "active"
                  : ["updating_db", "completed"].includes(
                      cancellationState.status
                    )
                  ? "completed"
                  : ["pending", "signing"].includes(cancellationState.status)
                  ? "pending"
                  : "pending",
            },
            {
              key: "updating_db",
              label: "Updating Database",
              icon: Database,
              status:
                cancellationState.status === "updating_db"
                  ? "active"
                  : cancellationState.status === "completed"
                  ? "completed"
                  : ["confirmed"].includes(cancellationState.status)
                  ? "pending"
                  : "pending",
            },
            {
              key: "completed",
              label: "Cancellation Complete",
              icon: CheckCircle2,
              status:
                cancellationState.status === "completed"
                  ? "completed"
                  : "pending",
            },
          ];

          return (
            <div className="space-y-4">
              <div className="space-y-3">
                {events.map((event, index) => {
                  const Icon = event.icon;
                  const isActive = event.status === "active";
                  const isCompleted = event.status === "completed";
                  const isCancelled = event.status === "cancelled";
                  const showLine = index < events.length - 1;

                  return (
                    <div key={event.key} className="flex items-start gap-3">
                      {/* Icon */}
                      <div className="flex-shrink-0 relative">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                            isCompleted
                              ? "bg-emerald-500 border-emerald-600 text-white"
                              : isActive
                              ? "bg-blue-500 border-blue-600 text-white animate-pulse"
                              : isCancelled
                              ? "bg-gray-400 border-gray-500 text-white"
                              : "bg-gray-200 dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-400 dark:text-gray-500"
                          }`}
                        >
                          {isActive &&
                          event.key !== "signing" &&
                          event.key !== "pending" ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : isCancelled ? (
                            <X className="w-5 h-5" />
                          ) : (
                            <Icon
                              className={`w-5 h-5 ${
                                isCompleted ? "text-white" : ""
                              }`}
                            />
                          )}
                        </div>
                        {/* Connecting Line */}
                        {showLine && (
                          <div
                            className={`absolute top-10 left-1/2 transform -translate-x-1/2 w-0.5 h-8 ${
                              isCompleted
                                ? "bg-emerald-500"
                                : isCancelled
                                ? "bg-gray-400"
                                : "bg-gray-200 dark:bg-gray-700"
                            }`}
                          />
                        )}
                      </div>

                      {/* Label */}
                      <div className="flex-1 pt-2">
                        <p
                          className={`text-sm font-medium ${
                            isActive
                              ? "text-blue-700 dark:text-blue-400"
                              : isCompleted
                              ? "text-emerald-700 dark:text-emerald-400"
                              : isCancelled
                              ? "text-gray-500 dark:text-gray-400 line-through"
                              : "text-gray-500 dark:text-gray-400"
                          }`}
                        >
                          {event.label}
                        </p>
                        {isActive &&
                          event.key === "pending" &&
                          cancellationState.txHash && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 font-mono">
                              {cancellationState.txHash.slice(0, 10)}...
                              {cancellationState.txHash.slice(-8)}
                            </p>
                          )}
                        {event.status === "completed" &&
                          event.key === "confirmed" &&
                          cancellationState.txHash && (
                            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                              ✓ Confirmed on blockchain
                            </p>
                          )}
                        {isCancelled && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            Cancelled by user
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Rejected State */}
              {cancellationState.status === "rejected" && (
                <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-amber-900 dark:text-amber-300">
                        Transaction Cancelled
                      </p>
                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                        You cancelled the transaction in your wallet. The
                        listing remains active.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Error State */}
              {cancellationState.status === "error" &&
                cancellationState.error && (
                  <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-red-900 dark:text-red-300">
                          Transaction Failed
                        </p>
                        <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                          {cancellationState.error}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

              {/* Success State */}
              {cancellationState.status === "completed" && (
                <div className="mt-4 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-emerald-900 dark:text-emerald-300">
                        Listing Cancelled Successfully!
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                        Your shares have been returned to your wallet and the
                        listing has been removed.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        };

        return (
          <div
            key={listing.id}
            className="group relative bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-200 dark:border-gray-700 hover:border-purple-300 dark:hover:border-purple-700 transition-all duration-300 overflow-hidden hover:shadow-2xl"
          >
            {/* Gradient overlay on hover */}
            <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 to-indigo-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

            <div className="relative p-6">
              {/* Header */}
              <div className="flex items-start justify-between mb-6">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                      <Store className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                      {listing.propertyName}
                    </h3>
                    {isOldListing && (
                      <span className="px-2 py-1 text-xs font-semibold rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-700">
                        Old Contract
                      </span>
                    )}
                    {listing.property?.propertyType && (
                      <span className="px-3 py-1 text-xs font-bold rounded-full bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-sm">
                        {listing.property.propertyType}
                      </span>
                    )}
                  </div>

                  {listing.property?.location && (
                    <div className="flex items-center text-sm text-gray-600 dark:text-gray-400 ml-12">
                      <MapPin className="w-4 h-4 mr-1.5" />
                      {listing.property.location}
                    </div>
                  )}
                </div>

                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // Additional guard check before calling - check in-flight lock
                    if (
                      inFlightListingsRef.current.has(listing.listingId) ||
                      processingRef.current !== null ||
                      isProcessing ||
                      isPending ||
                      isConfirming
                    ) {
                      return;
                    }
                    handleCancelListing(listing.listingId, listing.createdAt);
                  }}
                  disabled={
                    inFlightListingsRef.current.has(listing.listingId) ||
                    processingRef.current !== null ||
                    isProcessing ||
                    isCancelling ||
                    isCancelled ||
                    (isPending && isThisListing) ||
                    (isConfirming && isThisListing)
                  }
                  className="px-5 py-2.5 bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600 text-white rounded-xl font-semibold text-sm transition-all duration-300 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isProcessing ||
                  isCancelling ||
                  (isPending && isThisListing) ||
                  (isConfirming && isThisListing) ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Cancelling...
                    </>
                  ) : isCancelled ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Cancelled
                    </>
                  ) : (
                    <>
                      <X className="w-4 h-4" />
                      Cancel Listing
                    </>
                  )}
                </button>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
                <div className="p-4 bg-gradient-to-br from-purple-50 to-indigo-50 dark:from-purple-900/20 dark:to-indigo-900/20 rounded-xl border border-purple-200 dark:border-purple-800">
                  <div className="flex items-center gap-2 mb-1">
                    <Package className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <div className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                      Shares
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">
                    {Number(listing.sharesAmount).toLocaleString()}
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
                  <div className="flex items-center gap-2 mb-1">
                    <DollarSign className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                      Price/Share
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">
                    ${pricePerShare.toFixed(2)}
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-900/20 dark:to-green-900/20 rounded-xl border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                      Total Value
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    ${totalPrice.toFixed(2)}
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 rounded-xl border border-amber-200 dark:border-amber-800">
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                      Listed
                    </div>
                  </div>
                  <div className="text-sm font-bold text-gray-900 dark:text-white">
                    {new Date(listing.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </div>
                </div>
              </div>

              {/* Fee Info */}
              <div className="flex items-start gap-3 p-4 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 rounded-xl border border-amber-200 dark:border-amber-700">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-300">
                    <strong>After sale:</strong> You'll receive{" "}
                    <span className="font-bold">
                      ${(totalPrice * 0.975).toFixed(2)} USDC
                    </span>
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                    2.5% marketplace fee (${(totalPrice * 0.025).toFixed(2)})
                    deducted from total
                  </p>
                </div>
              </div>

              {/* Cancellation Status Dialog */}
              {showDialog && (
                <Modal
                  isOpen={showDialog}
                  onClose={() => {
                    // Only allow closing if completed, rejected, or error
                    if (
                      cancellationState?.status === "completed" ||
                      cancellationState?.status === "rejected" ||
                      cancellationState?.status === "error"
                    ) {
                      // Clear all state
                      setCancellationStates((prev) => {
                        const newMap = new Map(prev);
                        newMap.delete(listing.listingId);
                        return newMap;
                      });
                      setSelectedListingId(null);
                      setIsProcessing(false);
                    }
                  }}
                  title={
                    cancellationState?.status === "rejected"
                      ? "Transaction Cancelled"
                      : cancellationState?.status === "error"
                      ? "Transaction Failed"
                      : cancellationState?.status === "completed"
                      ? "Cancellation Complete"
                      : "Cancelling Listing"
                  }
                  description={
                    cancellationState?.status === "rejected"
                      ? "You cancelled the transaction in your wallet"
                      : cancellationState?.status === "error"
                      ? "An error occurred during cancellation"
                      : cancellationState?.status === "completed"
                      ? "Your listing has been successfully cancelled"
                      : "Please wait while we process your cancellation"
                  }
                  size="md"
                  showCloseButton={
                    cancellationState?.status === "completed" ||
                    cancellationState?.status === "rejected" ||
                    cancellationState?.status === "error"
                  }
                >
                  <EventStatusTimeline />
                </Modal>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
