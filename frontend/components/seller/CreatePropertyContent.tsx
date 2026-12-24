"use client";

import { useState, useEffect, useReducer, useMemo } from "react";
import {
  useAccount,
  useWriteContract,
  useWaitForTransactionReceipt,
  usePublicClient,
} from "wagmi";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { CONTRACTS, PROPERTY_SHARE_1155_ABI } from "@/lib/contracts";
import {
  extractTokenIdFromReceipt,
  extractTokenIdWithRetry,
  validateTokenId,
  getLatestTokenId,
} from "@/lib/contract-events";
// Note: uploadPropertyDocuments is deprecated - using API route for hybrid storage instead
import {
  HomeIcon,
  DocumentTextIcon,
  CameraIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline";
import {
  Loader2,
  Clock,
  CheckCircle,
  XCircle,
  Upload,
  Database,
  Link as LinkIcon,
  Wallet,
  FileText,
  Sparkles,
} from "lucide-react";
import { logger } from "@/lib/logger";
import { getContract } from "viem";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryClient";

type PropertyStep = 1 | 2 | 3 | 4;

interface PropertyFormData {
  name: string;
  location: string;
  propertyType: "VILLA" | "APARTMENT" | "LAND" | "COMMERCIAL" | "";
  totalShares: number;
  pricePerShare: number;
  bedrooms: number;
  bathrooms: number;
  squareFeet: number;
  yearBuilt: string;
  description: string;
  amenities: string[];
  expectedAPY: number;
  estimatedMonthlyRent: number;
  propertyValue: number;
  managementFee: number;
  titleDeed: File | null;
  titleImage: File | null; // Title/hero image (shown in listings)
  interiorImages: File[]; // Interior images (shown in property details)
  propertyImages: File[]; // Fallback for backward compatibility
  valuationReport: File | null;
  taxClearance: File | null;
}

const availableAmenities = [
  "WiFi",
  "Pool",
  "Gym",
  "Parking",
  "Security",
  "Garden",
  "AC",
  "Heating",
  "Balcony",
  "Elevator",
  "Pet Friendly",
  "Furnished",
];

// Transaction state reducer for property creation
type TransactionAction =
  | { type: "SET_UPLOADING_IPFS"; payload: boolean }
  | { type: "SET_SAVING_DB"; payload: boolean }
  | { type: "SET_PREPARING_TO_SAVE"; payload: boolean }
  | { type: "SET_SHOW_STATUS_DIALOG"; payload: boolean }
  | { type: "SET_CREATED_TOKEN_ID"; payload: string | null }
  | { type: "SET_TX_HASH"; payload: `0x${string}` | undefined }
  | { type: "SET_METADATA_URI"; payload: string }
  | { type: "SET_ERROR"; payload: string | null }
  | { type: "RESET_TRANSACTION" };

interface TransactionState {
  uploadingToIPFS: boolean;
  isSavingToDb: boolean;
  isPreparingToSave: boolean;
  showStatusDialog: boolean;
  createdTokenId: string | null;
  txHash: `0x${string}` | undefined;
  metadataUri: string;
  error: string | null;
}

const transactionReducer = (
  state: TransactionState,
  action: TransactionAction
): TransactionState => {
  switch (action.type) {
    case "SET_UPLOADING_IPFS":
      return { ...state, uploadingToIPFS: action.payload };
    case "SET_SAVING_DB":
      return { ...state, isSavingToDb: action.payload };
    case "SET_PREPARING_TO_SAVE":
      return { ...state, isPreparingToSave: action.payload };
    case "SET_SHOW_STATUS_DIALOG":
      return { ...state, showStatusDialog: action.payload };
    case "SET_CREATED_TOKEN_ID":
      return { ...state, createdTokenId: action.payload };
    case "SET_TX_HASH":
      return { ...state, txHash: action.payload };
    case "SET_METADATA_URI":
      return { ...state, metadataUri: action.payload };
    case "SET_ERROR":
      return { ...state, error: action.payload };
    case "RESET_TRANSACTION":
      return {
        uploadingToIPFS: false,
        isSavingToDb: false,
        isPreparingToSave: false,
        showStatusDialog: false,
        createdTokenId: null,
        txHash: undefined,
        metadataUri: "",
        error: null,
      };
    default:
      return state;
  }
};

export function CreatePropertyContent() {
  const router = useRouter();
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const queryClient = useQueryClient();

  // Form step state
  const [currentStep, setCurrentStep] = useState<PropertyStep>(1);

  // Transaction state with reducer
  const [transactionState, transactionDispatch] = useReducer(
    transactionReducer,
    {
      uploadingToIPFS: false,
      isSavingToDb: false,
      isPreparingToSave: false,
      showStatusDialog: false,
      createdTokenId: null,
      txHash: undefined,
      metadataUri: "",
      error: null,
    }
  );

  // Extract values for easier access
  const {
    uploadingToIPFS,
    isSavingToDb,
    isPreparingToSave,
    showStatusDialog,
    createdTokenId,
    txHash,
    metadataUri,
    error,
  } = transactionState;

  // Helper functions to dispatch actions
  const setUploadingToIPFS = (value: boolean) =>
    transactionDispatch({ type: "SET_UPLOADING_IPFS", payload: value });
  const setIsSavingToDb = (value: boolean) =>
    transactionDispatch({ type: "SET_SAVING_DB", payload: value });
  const setIsPreparingToSave = (value: boolean) =>
    transactionDispatch({ type: "SET_PREPARING_TO_SAVE", payload: value });
  const setShowStatusDialog = (value: boolean) =>
    transactionDispatch({ type: "SET_SHOW_STATUS_DIALOG", payload: value });
  const setCreatedTokenId = (value: string | null) =>
    transactionDispatch({ type: "SET_CREATED_TOKEN_ID", payload: value });
  const setTxHash = (value: `0x${string}` | undefined) =>
    transactionDispatch({ type: "SET_TX_HASH", payload: value });
  const setMetadataUri = (value: string) =>
    transactionDispatch({ type: "SET_METADATA_URI", payload: value });
  const setError = (value: string | null) =>
    transactionDispatch({ type: "SET_ERROR", payload: value });

  const { writeContractAsync, isPending } = useWriteContract();
  const {
    isLoading: isConfirming,
    isSuccess,
    data: receipt,
  } = useWaitForTransactionReceipt({ hash: txHash });

  // Save to database after successful transaction
  useEffect(() => {
    if (
      isSuccess &&
      txHash &&
      receipt &&
      !isSavingToDb &&
      !createdTokenId &&
      !isPreparingToSave &&
      metadataUri &&
      publicClient
    ) {
      // Get tokenId from contract (propertyCount method is more reliable)
      const extractAndSave = async () => {
        setIsPreparingToSave(true);
        try {
          logger.info(
            "✅ Transaction confirmed, getting tokenId from contract",
            { txHash }
          );

          // Get latest tokenId from contract (most reliable method)
          const propertyContract = getContract({
            address: CONTRACTS.PropertyShare1155,
            abi: PROPERTY_SHARE_1155_ABI,
            client: publicClient,
          });

          // Wait a bit for the transaction to be fully processed
          await new Promise((resolve) => setTimeout(resolve, 2000));

          let tokenId = await getLatestTokenId(propertyContract);

          // If propertyCount returns 0 or fails, try event extraction as fallback
          if (!tokenId || tokenId === 0n) {
            logger.debug("Trying event extraction as fallback");
            tokenId = extractTokenIdFromReceipt(receipt as any);
            if (!tokenId) {
              tokenId = await extractTokenIdWithRetry(txHash, publicClient, 2);
            }
          }

          if (tokenId) {
            const tokenIdStr = tokenId.toString();
            logger.info("🎯 TokenId obtained", {
              tokenId: tokenIdStr,
              method: "extraction/contract",
            });

            // Validate tokenId before saving
            const propertyContract = getContract({
              address: CONTRACTS.PropertyShare1155,
              abi: PROPERTY_SHARE_1155_ABI,
              client: publicClient,
            });

            const isValid = await validateTokenId(tokenIdStr, propertyContract);

            if (isValid) {
              logger.info("✅ TokenId validated successfully", {
                tokenId: tokenIdStr,
              });
              setCreatedTokenId(tokenIdStr);
              await saveToDatabase(tokenIdStr, metadataUri);
            } else {
              logger.error("❌ TokenId validation failed", {
                tokenId: tokenIdStr,
              });
              alert(
                "⚠️ Property created on blockchain but tokenId validation failed. Please contact support with transaction hash: " +
                  txHash
              );
              // Still try to save - admin can fix later
              setCreatedTokenId(tokenIdStr);
              await saveToDatabase(tokenIdStr, metadataUri);
            }
          } else {
            // All methods failed - don't use timestamp fallback!
            logger.error("❌ All tokenId extraction methods failed", {
              txHash,
            });
            alert(
              "⚠️ Property created on blockchain but tokenId extraction failed. Transaction: " +
                txHash +
                "\n\nPlease contact support to complete the listing."
            );
            // Redirect without saving to database
            setTimeout(() => {
              router.push("/seller/properties");
            }, 3000);
          }
        } catch (error) {
          logger.error("❌ Error in post-transaction flow", error);
          alert(
            "⚠️ Property created on blockchain but database save failed. Transaction: " +
              txHash +
              "\n\nPlease contact support."
          );
          // Redirect anyway - property exists on-chain
          setTimeout(() => {
            router.push("/seller/properties");
          }, 3000);
        } finally {
          setIsPreparingToSave(false);
        }
      };

      extractAndSave();
    }
  }, [
    isSuccess,
    txHash,
    receipt,
    metadataUri,
    publicClient,
    isSavingToDb,
    createdTokenId,
    isPreparingToSave,
  ]);

  const [formData, setFormData] = useState<PropertyFormData>({
    name: "",
    location: "",
    propertyType: "",
    totalShares: 1000,
    pricePerShare: 15000,
    bedrooms: 3,
    bathrooms: 2,
    squareFeet: 1500,
    yearBuilt: new Date().getFullYear().toString(),
    description: "",
    amenities: [],
    expectedAPY: 8.5,
    estimatedMonthlyRent: 50000,
    propertyValue: 15000000,
    managementFee: 10,
    titleDeed: null,
    titleImage: null,
    interiorImages: [],
    propertyImages: [], // Fallback for backward compatibility
    valuationReport: null,
    taxClearance: null,
  });

  const handleFileChange = (
    field: keyof PropertyFormData,
    file: File | null
  ) => {
    setFormData({ ...formData, [field]: file });
  };

  const handleMultipleFiles = (files: FileList | null) => {
    if (files) {
      setFormData({ ...formData, propertyImages: Array.from(files) });
    }
  };

  const handleTitleImage = (file: File | null) => {
    setFormData({ ...formData, titleImage: file });
  };

  const handleInteriorImages = (files: FileList | null) => {
    if (files) {
      setFormData({ ...formData, interiorImages: Array.from(files) });
    }
  };

  const toggleAmenity = (amenity: string) => {
    const current = formData.amenities;
    if (current.includes(amenity)) {
      setFormData({
        ...formData,
        amenities: current.filter((a) => a !== amenity),
      });
    } else {
      setFormData({ ...formData, amenities: [...current, amenity] });
    }
  };

  const uploadToIPFS = async (): Promise<string> => {
    if (!address) throw new Error("Wallet not connected");

    setUploadingToIPFS(true);
    try {
      logger.info("📤 Starting hybrid storage upload (Supabase + IPFS)", { propertyName: formData.name });

      // Use new hybrid storage API route: images to Supabase, documents to IPFS
      const formDataToUpload = new FormData();
      
      // Add text fields
      formDataToUpload.append('name', formData.name);
      formDataToUpload.append('description', formData.description);
      formDataToUpload.append('location', formData.location);
      formDataToUpload.append('propertyType', formData.propertyType);
      formDataToUpload.append('totalShares', formData.totalShares.toString());
      formDataToUpload.append('pricePerShare', formData.pricePerShare.toString());
      formDataToUpload.append('expectedReturn', formData.expectedAPY.toString());
      formDataToUpload.append('amenities', JSON.stringify(formData.amenities));
      formDataToUpload.append('propertyDetails', JSON.stringify({
        bedrooms: formData.bedrooms,
        bathrooms: formData.bathrooms,
        area: formData.squareFeet,
        yearBuilt: formData.yearBuilt || new Date().getFullYear(),
        propertyValue: formData.propertyValue,
      }));
      formDataToUpload.append('seller', address);

      // Add title image (will be uploaded to Supabase Storage)
      if (formData.titleImage) {
        formDataToUpload.append('titleImage', formData.titleImage);
      }

      // Add interior images (will be uploaded to Supabase Storage)
      formData.interiorImages.forEach((image) => {
        formDataToUpload.append('interiorImages', image);
      });

      // Fallback: add propertyImages for backward compatibility (if no titleImage/interiorImages)
      if (!formData.titleImage && formData.propertyImages.length > 0) {
        formData.propertyImages.forEach((image) => {
          formDataToUpload.append('propertyImages', image);
        });
      }

      // Add documents (will be uploaded to Pinata/IPFS)
      if (formData.titleDeed) {
        formDataToUpload.append('titleDeed', formData.titleDeed);
      }
      if (formData.valuationReport) {
        formDataToUpload.append('valuationReport', formData.valuationReport);
      }
      if (formData.taxClearance) {
        formDataToUpload.append('legalDocuments', formData.taxClearance); // API expects 'legalDocuments'
      }

      // Call the hybrid storage API route
      const response = await fetch('/api/property/upload-metadata', {
        method: 'POST',
        body: formDataToUpload,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Upload failed' }));
        const errorMessage = errorData.error || errorData.message || errorData.details || `Upload failed: ${response.status}`;
        logger.error("API route error response", { status: response.status, errorData });
        throw new Error(errorMessage);
      }

      const result = await response.json();

      if (!result.success || !result.metadataUri) {
        const errorMessage = result.error || result.message || result.details || 'Metadata upload failed';
        logger.error("Upload result indicates failure", { result });
        throw new Error(errorMessage);
      }

      logger.info("✅ Hybrid storage upload complete", {
        metadataUri: result.metadataUri,
        metadataHash: result.metadataHash,
        imageUrls: result.imageUrls?.length || 0,
        documentHashes: Object.keys(result.documentHashes || {}).length,
      });

      return result.metadataUri;
    } catch (error) {
      logger.error("❌ Hybrid storage upload error", error);
      throw error;
    } finally {
      setUploadingToIPFS(false);
    }
  };

  const saveToDatabase = async (tokenId: string, metadataUri: string) => {
    if (!address || !txHash) return;

    setIsSavingToDb(true);
    try {
      logger.info("💾 Saving property to database", {
        tokenId,
        metadataUri,
        txHash,
      });

      // Fetch the metadata to get image URLs (with caching)
      let imageUrls: string[] = [];
      try {
        const { fetchMetadataFromIPFS } = await import(
          "@/lib/image-utils-optimized"
        );
        const metadata = await fetchMetadataFromIPFS(metadataUri, {
          timeout: 10000,
          useCache: true,
        });
        if (metadata) {
          imageUrls = metadata.images || [];
          logger.info("📸 Extracted image URLs from metadata", {
            count: imageUrls.length,
          });
        }
      } catch (err) {
        logger.warn("⚠️ Could not fetch metadata for images", { error: err });
        // Fallback to empty array
        imageUrls = [];
      }

      // Parse location into address components (simple split)
      const locationParts = formData.location.split(",").map((s) => s.trim());
      const city = locationParts[0] || "Unknown City";
      const state = locationParts[1] || "Unknown State";

      const response = await fetch("/api/properties/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Transaction verification (replaces signature)
          transaction_hash: txHash,
          // Property data
          token_id: tokenId,
          seller_wallet: address.toLowerCase(),
          name: formData.name,
          description: formData.description,
          location: formData.location,
          address: formData.location, // Full address
          city: city,
          state: state,
          zipcode: "000000", // Default zipcode
          property_type: formData.propertyType, // Already in uppercase
          total_shares: formData.totalShares,
          price_per_share: formData.pricePerShare.toString(),
          images: imageUrls, // Use IPFS URLs instead of filenames
          amenities: formData.amenities,
          metadata_uri: metadataUri,
          status: "DRAFT", // Using property_status enum value
        }),
      });

      const data = await response.json();

      if (response.ok) {
        logger.info("✅ Property saved to database", { tokenId, data });
        setCreatedTokenId(tokenId);

        // Invalidate queries to refresh property lists immediately
        queryClient.invalidateQueries({ queryKey: queryKeys.properties() });
        queryClient.invalidateQueries({ queryKey: queryKeys.listings() });
        logger.info("🔄 Invalidated property and listing queries");

        setTimeout(() => {
          router.push("/seller/properties");
        }, 2000);
      } else {
        const errorMessage = data.error || data.message || "Unknown error";
        const errorDetails = data.details || "";
        logger.error("⚠️ Failed to save property to database", {
          status: response.status,
          error: errorMessage,
          details: errorDetails,
          fullResponse: data,
        });

        // Show user-friendly error message
        alert(
          `Failed to save property to database:\n${errorMessage}\n\n` +
            (errorDetails ? `Details: ${errorDetails}\n\n` : "") +
            "The property was created on the blockchain. Please contact support if this persists."
        );

        // Still redirect - property exists on-chain
        setCreatedTokenId(tokenId);
        setTimeout(() => {
          router.push("/seller/properties");
        }, 2000);
      }
    } catch (error: any) {
      logger.error("❌ Error saving property to database", {
        error,
        message: error?.message,
        stack: error?.stack,
      });

      // Show user-friendly error message
      alert(
        `Error saving property to database:\n${
          error?.message || "Unknown error"
        }\n\n` +
          "The property was created on the blockchain. Please contact support if this persists."
      );

      // Still redirect - property exists on-chain
      setCreatedTokenId(tokenId);
      setTimeout(() => {
        router.push("/seller/properties");
      }, 2000);
    } finally {
      setIsSavingToDb(false);
    }
  };

  const handleCreateProperty = async () => {
    try {
      if (!address) {
        alert("Please connect your wallet first");
        return;
      }

      setError(null);
      // Show dialog immediately for upload status
      setShowStatusDialog(true);
      setUploadingToIPFS(true);

      logger.info("🚀 Starting property creation", {
        name: formData.name,
        address,
      });

      // STEP 1: Pre-upload everything (Supabase + Pinata) BEFORE blockchain transaction
      // Dialog is already showing with uploading status
      const uploadedMetadataUri = await uploadToIPFS();
      setMetadataUri(uploadedMetadataUri);
      setUploadingToIPFS(false);
      // Keep dialog open - it will show next steps (pending, confirming, saving_db, completed)

      // STEP 2: Convert pricePerShare to USDC format (6 decimals)
      const pricePerShareInUSDC = BigInt(formData.pricePerShare) * BigInt(1e6);

      logger.info("⛓️ Creating property on blockchain", {
        metadataUri: uploadedMetadataUri,
        pricePerShare: pricePerShareInUSDC.toString(),
        contract: CONTRACTS.PropertyShare1155,
        seller: address,
      });

      // STEP 3: Seller directly calls contract (pays gas)
      const hash = await writeContractAsync({
        address: CONTRACTS.PropertyShare1155,
        abi: PROPERTY_SHARE_1155_ABI,
        functionName: "createProperty",
        args: [
          formData.name,
          formData.location,
          BigInt(formData.totalShares),
          pricePerShareInUSDC,
          uploadedMetadataUri,
          address!, // initialOwner = seller
          BigInt(0), // no initial mint
        ],
      });

      setTxHash(hash);
      logger.info("✅ Transaction submitted", { hash });

      // STEP 4: After transaction confirms, useEffect will save to database
    } catch (error) {
      const errorMessage =
        typeof error === "object" && error !== null && "message" in error
          ? String(error.message)
          : typeof error === "string"
          ? error
          : "Unknown error occurred";

      logger.error("Property creation error", error);

      // Show sanitized error to user (don't expose internal details)
      let userMessage =
        "An error occurred while creating the property. Please try again.";

      if (errorMessage.includes("User rejected")) {
        userMessage = "Transaction cancelled by user";
        // Close dialog if user cancelled
        setShowStatusDialog(false);
        setUploadingToIPFS(false);
      } else if (errorMessage.includes("insufficient funds")) {
        userMessage =
          "Insufficient funds for gas. Please add ETH to your wallet.";
      } else if (errorMessage.toLowerCase().includes("failed to fetch")) {
        userMessage =
          "Network error. Please check your connection and try again.";
      } else if (process.env.NODE_ENV === "development") {
        // Only show detailed errors in development
        userMessage = `Error: ${errorMessage}`;
      }

      setError(userMessage);
      setUploadingToIPFS(false);
      // Keep dialog open to show error
    }
  };

  const isStep1Valid =
    formData.name &&
    formData.location &&
    formData.propertyType &&
    formData.totalShares > 0 &&
    formData.pricePerShare > 0;
  const isStep2Valid = formData.description && formData.squareFeet > 0;
  const isStep3Valid = formData.expectedAPY > 0 && formData.propertyValue > 0;
  const isStep4Valid = formData.titleDeed && (formData.titleImage || formData.propertyImages.length > 0);

  // Determine current status for dialog
  const getCurrentStatus = () => {
    if (error) return "error";
    // Only show completed when transaction is confirmed AND saving is done AND we have tokenId
    if (
      isSuccess &&
      !isSavingToDb &&
      !isConfirming &&
      !isPreparingToSave &&
      createdTokenId
    )
      return "completed";
    if (isSavingToDb) return "saving_db";
    // Show confirming if still confirming OR if preparing to save (between confirmation and saving)
    if (isConfirming || (isSuccess && isPreparingToSave && !isSavingToDb))
      return "confirming";
    if (isPending) return "pending";
    if (uploadingToIPFS) return "uploading";
    return null;
  };

  const currentStatus = getCurrentStatus();

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-primary-50/30 py-12 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Enhanced Header with Gradient */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-primary-500 to-web3-500 shadow-xl mb-6 transform hover:scale-105 transition-transform duration-300">
            <HomeIcon className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-5xl font-extrabold mb-4 bg-gradient-to-r from-primary-600 via-primary-500 to-web3-500 bg-clip-text text-transparent">
            List Your Property
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Fractionalize your property and get instant funding from investors
            worldwide
          </p>
        </div>

        {/* Enhanced Progress Steps with Icons */}
        <div className="mb-10 bg-white rounded-2xl shadow-lg p-6 border border-gray-100">
          <div className="flex justify-between items-center relative">
            {/* Progress Line Background */}
            <div className="absolute top-5 left-0 right-0 h-1 bg-gray-200 rounded-full -z-0" />
            {/* Progress Line Fill */}
            <div
              className="absolute top-5 left-0 h-1 bg-gradient-to-r from-primary-500 to-web3-500 rounded-full transition-all duration-500 -z-0"
              style={{
                width: `${((currentStep - 1) / 3) * 100}%`,
              }}
            />

            {[
              { step: 1, label: "Basic Info", icon: "📋" },
              { step: 2, label: "Details", icon: "🏠" },
              { step: 3, label: "Financial", icon: "💰" },
              { step: 4, label: "Documents", icon: "📄" },
            ].map((item, idx) => (
              <div
                key={item.step}
                className="flex flex-col items-center flex-1 relative z-10"
              >
                <div
                  className={`flex items-center justify-center w-12 h-12 rounded-full font-bold text-lg shadow-lg transition-all duration-300 transform ${
                    currentStep >= item.step
                      ? "bg-gradient-to-br from-primary-500 to-web3-500 text-white scale-110 ring-4 ring-primary-200"
                      : "bg-white text-gray-400 border-2 border-gray-300"
                  }`}
                >
                  {currentStep > item.step ? (
                    <CheckCircleIcon className="w-6 h-6" />
                  ) : (
                    <span>{item.step}</span>
                  )}
                </div>
                <span
                  className={`mt-3 text-sm font-semibold transition-colors duration-300 ${
                    currentStep >= item.step
                      ? "text-primary-600"
                      : "text-gray-500"
                  }`}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Step 1: Basic Information */}
        {currentStep === 1 && (
          <Card className="shadow-xl border-0 overflow-hidden">
            <div className="bg-gradient-to-r from-primary-500 to-web3-500 p-6 text-white">
              <h2 className="text-3xl font-bold flex items-center gap-3">
                <span className="text-4xl">📋</span>
                Basic Information
              </h2>
              <p className="text-primary-100 mt-2">
                Let's start with the essentials
              </p>
            </div>
            <div className="p-8">
              <div className="space-y-4">
                <Input
                  label="Property Name"
                  placeholder="e.g., Luxury Villa in Goa"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />

                <Input
                  label="Location"
                  placeholder="e.g., Candolim, Goa"
                  value={formData.location}
                  onChange={(e) =>
                    setFormData({ ...formData, location: e.target.value })
                  }
                  required
                />

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Property Type *
                  </label>
                  <div className="grid md:grid-cols-4 gap-4">
                    {[
                      { value: "VILLA", label: "🏡 Villa" },
                      { value: "APARTMENT", label: "🏢 Apartment" },
                      { value: "LAND", label: "� Land" },
                      { value: "COMMERCIAL", label: "� Commercial" },
                    ].map((option) => {
                      const isSelected = formData.propertyType === option.value;
                      const colors = {
                        VILLA: "from-purple-500 to-pink-500",
                        APARTMENT: "from-blue-500 to-cyan-500",
                        LAND: "from-green-500 to-emerald-500",
                        COMMERCIAL: "from-amber-500 to-orange-500",
                      };
                      return (
                        <div
                          key={option.value}
                          className={`relative cursor-pointer rounded-xl p-6 text-center transition-all duration-300 transform hover:scale-105 ${
                            isSelected
                              ? `bg-gradient-to-br ${
                                  colors[option.value as keyof typeof colors]
                                } text-white shadow-xl ring-4 ring-primary-200 scale-105`
                              : "bg-white border-2 border-gray-200 text-gray-700 hover:border-primary-300 hover:shadow-lg"
                          }`}
                          onClick={() =>
                            setFormData({
                              ...formData,
                              propertyType: option.value as any,
                            })
                          }
                        >
                          <div className="text-3xl mb-2">
                            {option.label.split(" ")[0]}
                          </div>
                          <div
                            className={`font-bold text-base ${
                              isSelected ? "text-white" : "text-gray-900"
                            }`}
                          >
                            {option.label.split(" ").slice(1).join(" ")}
                          </div>
                          {isSelected && (
                            <div className="absolute top-2 right-2">
                              <CheckCircleIcon className="w-5 h-5 text-white" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <Input
                    label="Total Shares"
                    type="number"
                    min={1}
                    value={formData.totalShares}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        totalShares: parseInt(e.target.value) || 0,
                      })
                    }
                    helperText="Number of fractional shares to create"
                    required
                  />
                  <Input
                    label="Price per Share (₹)"
                    type="number"
                    min={100}
                    value={formData.pricePerShare}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        pricePerShare: parseInt(e.target.value) || 0,
                      })
                    }
                    helperText="Minimum ₹100 per share"
                    required
                  />
                </div>

                <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 border-2 border-blue-200 rounded-xl p-6 shadow-md hover:shadow-lg transition-shadow duration-300">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg">
                      <span className="text-2xl">💡</span>
                    </div>
                    <div className="font-bold text-blue-900 text-lg">
                      Funding Potential
                    </div>
                  </div>
                  <div className="text-4xl font-extrabold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-2">
                    ₹
                    {(
                      formData.totalShares * formData.pricePerShare
                    ).toLocaleString()}
                  </div>
                  <div className="text-sm text-blue-800 font-medium">
                    Total capital you'll receive (minus 2% platform fee)
                  </div>
                </div>

                <div className="flex justify-end pt-6">
                  <Button
                    onClick={() => setCurrentStep(2)}
                    disabled={!isStep1Valid}
                    className="px-8 py-3 text-lg font-semibold bg-gradient-to-r from-primary-500 to-web3-500 hover:from-primary-600 hover:to-web3-600 shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    Next: Property Details →
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Step 2: Property Details */}
        {currentStep === 2 && (
          <Card className="shadow-xl border-0 overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-500 to-teal-500 p-6 text-white">
              <h2 className="text-3xl font-bold flex items-center gap-3">
                <span className="text-4xl">🏠</span>
                Property Details
              </h2>
              <p className="text-emerald-100 mt-2">
                Tell us more about your property
              </p>
            </div>
            <div className="p-8">
              <div className="space-y-4">
                <div className="grid md:grid-cols-3 gap-4">
                  <Input
                    label="Bedrooms"
                    type="number"
                    min={1}
                    value={formData.bedrooms}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        bedrooms: parseInt(e.target.value) || 0,
                      })
                    }
                  />
                  <Input
                    label="Bathrooms"
                    type="number"
                    min={1}
                    value={formData.bathrooms}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        bathrooms: parseInt(e.target.value) || 0,
                      })
                    }
                  />
                  <Input
                    label="Square Feet"
                    type="number"
                    min={100}
                    value={formData.squareFeet}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        squareFeet: parseInt(e.target.value) || 0,
                      })
                    }
                    required
                  />
                </div>

                <Input
                  label="Year Built"
                  type="number"
                  min={1900}
                  max={new Date().getFullYear()}
                  value={formData.yearBuilt}
                  onChange={(e) =>
                    setFormData({ ...formData, yearBuilt: e.target.value })
                  }
                />

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description *
                  </label>
                  <textarea
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
                    rows={5}
                    placeholder="Describe your property..."
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-4">
                    Amenities
                  </label>
                  <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                    {availableAmenities.map((amenity) => {
                      const isSelected = formData.amenities.includes(amenity);
                      return (
                        <div
                          key={amenity}
                          className={`cursor-pointer rounded-lg px-4 py-3 text-center font-medium transition-all duration-300 transform hover:scale-105 ${
                            isSelected
                              ? "bg-gradient-to-r from-primary-500 to-web3-500 text-white shadow-lg ring-2 ring-primary-200"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200 border-2 border-transparent hover:border-primary-300"
                          }`}
                          onClick={() => toggleAmenity(amenity)}
                        >
                          {amenity}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-between pt-6">
                  <Button
                    variant="ghost"
                    onClick={() => setCurrentStep(1)}
                    className="px-6 py-3 text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-all duration-300"
                  >
                    ← Back
                  </Button>
                  <Button
                    onClick={() => setCurrentStep(3)}
                    disabled={!isStep2Valid}
                    className="px-8 py-3 text-lg font-semibold bg-gradient-to-r from-primary-500 to-web3-500 hover:from-primary-600 hover:to-web3-600 shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    Next: Financial Details →
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Step 3: Financial Details */}
        {currentStep === 3 && (
          <Card className="shadow-xl border-0 overflow-hidden">
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-6 text-white">
              <h2 className="text-3xl font-bold flex items-center gap-3">
                <span className="text-4xl">💰</span>
                Financial Details
              </h2>
              <p className="text-amber-100 mt-2">
                Set your investment parameters
              </p>
            </div>
            <div className="p-8">
              <div className="space-y-4">
                <Input
                  label="Expected Annual Yield (%)"
                  type="number"
                  step="0.1"
                  min={0}
                  value={formData.expectedAPY}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      expectedAPY: parseFloat(e.target.value) || 0,
                    })
                  }
                  required
                />

                <Input
                  label="Estimated Monthly Rent (₹)"
                  type="number"
                  min={0}
                  value={formData.estimatedMonthlyRent}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      estimatedMonthlyRent: parseInt(e.target.value) || 0,
                    })
                  }
                />

                <Input
                  label="Property Valuation (₹)"
                  type="number"
                  min={0}
                  value={formData.propertyValue}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      propertyValue: parseInt(e.target.value) || 0,
                    })
                  }
                  required
                />

                <Input
                  label="Management Fee (%)"
                  type="number"
                  min={0}
                  max={50}
                  value={formData.managementFee}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      managementFee: parseInt(e.target.value) || 0,
                    })
                  }
                />

                <div className="bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 border-2 border-green-200 rounded-xl p-6 shadow-md hover:shadow-lg transition-shadow duration-300">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-lg">
                      <span className="text-2xl">📊</span>
                    </div>
                    <h4 className="font-bold text-green-900 text-lg">
                      Investment Metrics
                    </h4>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between items-center p-3 bg-white/60 rounded-lg">
                      <span className="text-green-800 font-medium">
                        Monthly Investor Returns:
                      </span>
                      <span className="font-bold text-green-700 text-lg">
                        ₹
                        {Math.floor(
                          formData.estimatedMonthlyRent *
                            (1 - formData.managementFee / 100)
                        ).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-white/60 rounded-lg">
                      <span className="text-green-800 font-medium">
                        Return per Share/Month:
                      </span>
                      <span className="font-bold text-green-700 text-lg">
                        ₹
                        {Math.floor(
                          (formData.estimatedMonthlyRent *
                            (1 - formData.managementFee / 100)) /
                            formData.totalShares
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between pt-6">
                  <Button
                    variant="ghost"
                    onClick={() => setCurrentStep(2)}
                    className="px-6 py-3 text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-all duration-300"
                  >
                    ← Back
                  </Button>
                  <Button
                    onClick={() => setCurrentStep(4)}
                    disabled={!isStep3Valid}
                    className="px-8 py-3 text-lg font-semibold bg-gradient-to-r from-primary-500 to-web3-500 hover:from-primary-600 hover:to-web3-600 shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    Next: Documents →
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Step 4: Documents & Images */}
        {currentStep === 4 && (
          <Card className="shadow-xl border-0 overflow-hidden">
            <div className="bg-gradient-to-r from-purple-500 to-pink-500 p-6 text-white">
              <h2 className="text-3xl font-bold flex items-center gap-3">
                <span className="text-4xl">📄</span>
                Documents & Images
              </h2>
              <p className="text-purple-100 mt-2">
                Upload required documents and property images
              </p>
            </div>
            <div className="p-8">
              <div className="space-y-6">
                {/* Title/Hero Image */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Title Image (Hero) * 
                    <span className="text-xs font-normal text-gray-500 ml-2">
                      Main image shown in listings and property cards
                    </span>
                  </label>
                  <div className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center hover:border-primary-500 hover:bg-primary-50/50 transition-all duration-300 cursor-pointer group">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleTitleImage(e.target.files?.[0] || null)
                      }
                      className="hidden"
                      id="title-image"
                    />
                    <label htmlFor="title-image" className="cursor-pointer">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-primary-100 to-web3-100 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                        <CameraIcon className="w-8 h-8 text-primary-600" />
                      </div>
                      <div
                        className={`text-base font-semibold ${
                          formData.titleImage
                            ? "text-primary-600"
                            : "text-gray-600"
                        }`}
                      >
                        {formData.titleImage
                          ? `✓ ${formData.titleImage.name}`
                          : "Click to upload title/hero image"}
                      </div>
                      <div className="text-xs text-gray-500 mt-2">
                        PNG, JPG, WEBP, AVIF, or GIF up to 10MB - Best viewed at 1200x800px
                      </div>
                      {formData.titleImage && (
                        <div className="mt-4">
                          <img
                            src={URL.createObjectURL(formData.titleImage)}
                            alt="Title image preview"
                            className="max-w-full max-h-48 mx-auto rounded-lg shadow-md"
                          />
                        </div>
                      )}
                    </label>
                  </div>
                </div>

                {/* Interior Images */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Interior Images 
                    <span className="text-xs font-normal text-gray-500 ml-2">
                      Additional images shown in property details (Optional, Max 10)
                    </span>
                  </label>
                  <div className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center hover:border-primary-500 hover:bg-primary-50/50 transition-all duration-300 cursor-pointer group">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => handleInteriorImages(e.target.files)}
                      className="hidden"
                      id="interior-images"
                    />
                    <label htmlFor="interior-images" className="cursor-pointer">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-purple-100 to-pink-100 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                        <CameraIcon className="w-8 h-8 text-purple-600" />
                      </div>
                      <div
                        className={`text-base font-semibold ${
                          formData.interiorImages.length > 0
                            ? "text-primary-600"
                            : "text-gray-600"
                        }`}
                      >
                        {formData.interiorImages.length > 0
                          ? `✓ ${formData.interiorImages.length} interior image${
                              formData.interiorImages.length > 1 ? "s" : ""
                            } selected`
                          : "Click to upload interior images"}
                      </div>
                      <div className="text-xs text-gray-500 mt-2">
                        PNG, JPG, WEBP, AVIF, or GIF up to 10MB each
                      </div>
                      {formData.interiorImages.length > 0 && (
                        <div className="grid grid-cols-3 gap-2 mt-4">
                          {formData.interiorImages.slice(0, 6).map((img, idx) => (
                            <img
                              key={idx}
                              src={URL.createObjectURL(img)}
                              alt={`Interior ${idx + 1}`}
                              className="w-full h-24 object-cover rounded-lg shadow-sm"
                            />
                          ))}
                          {formData.interiorImages.length > 6 && (
                            <div className="w-full h-24 flex items-center justify-center rounded-lg bg-gray-100 text-gray-500 text-sm font-semibold">
                              +{formData.interiorImages.length - 6} more
                            </div>
                          )}
                        </div>
                      )}
                    </label>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      Title Deed *
                    </label>
                    <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-primary-500 hover:bg-primary-50/50 transition-all duration-300 cursor-pointer group">
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(e) =>
                          handleFileChange(
                            "titleDeed",
                            e.target.files?.[0] || null
                          )
                        }
                        className="hidden"
                        id="title-deed"
                      />
                      <label htmlFor="title-deed" className="cursor-pointer">
                        <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                          <DocumentTextIcon className="w-7 h-7 text-blue-600" />
                        </div>
                        <div
                          className={`text-sm font-semibold ${
                            formData.titleDeed
                              ? "text-primary-600"
                              : "text-gray-600"
                          }`}
                        >
                          {formData.titleDeed
                            ? `✓ ${formData.titleDeed.name}`
                            : "Upload Title Deed"}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          PDF or Image
                        </div>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      Valuation Report
                    </label>
                    <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-primary-500 hover:bg-primary-50/50 transition-all duration-300 cursor-pointer group">
                      <input
                        type="file"
                        accept=".pdf"
                        onChange={(e) =>
                          handleFileChange(
                            "valuationReport",
                            e.target.files?.[0] || null
                          )
                        }
                        className="hidden"
                        id="valuation"
                      />
                      <label htmlFor="valuation" className="cursor-pointer">
                        <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-gradient-to-br from-green-100 to-emerald-100 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                          <DocumentTextIcon className="w-7 h-7 text-green-600" />
                        </div>
                        <div
                          className={`text-sm font-semibold ${
                            formData.valuationReport
                              ? "text-primary-600"
                              : "text-gray-600"
                          }`}
                        >
                          {formData.valuationReport
                            ? `✓ ${formData.valuationReport.name}`
                            : "Upload Report"}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          PDF format
                        </div>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 border-2 border-amber-200 rounded-xl p-6 shadow-md">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
                      <span className="text-xl">⚠️</span>
                    </div>
                    <h4 className="font-bold text-amber-900 text-lg">
                      Document Requirements
                    </h4>
                  </div>
                  <ul className="text-sm text-amber-800 space-y-2 ml-13">
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                      All documents must be clear and legible
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                      Admin will verify all documents before approval
                    </li>
                  </ul>
                </div>

                <div className="flex justify-between pt-8">
                  <Button
                    variant="ghost"
                    onClick={() => setCurrentStep(3)}
                    className="px-6 py-3 text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-all duration-300"
                  >
                    ← Back
                  </Button>
                  <Button
                    onClick={handleCreateProperty}
                    disabled={!isStep4Valid || isSuccess || showStatusDialog}
                    isLoading={false}
                    className="px-10 py-4 text-lg font-bold bg-gradient-to-r from-primary-500 to-web3-500 hover:from-primary-600 hover:to-web3-600 shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    {showStatusDialog
                      ? "Processing..."
                      : uploadingToIPFS
                      ? "Uploading to IPFS..."
                      : isPending
                      ? "Confirm in Wallet..."
                      : isConfirming
                      ? "Creating on Blockchain..."
                      : isSavingToDb
                      ? "Saving to Database..."
                      : "🚀 Submit for Approval"}
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Enhanced Full Event Dialog with Glass Effect */}
      {showStatusDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop with blur */}
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" />
          
          {/* Glass effect modal */}
          <div className="relative w-full max-w-lg transform transition-all">
            <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-8 space-y-6">
              {/* Header with icon */}
              <div className="text-center space-y-3">
                <div className={`inline-flex items-center justify-center w-20 h-20 rounded-full backdrop-blur-sm border ${
                  currentStatus === "error"
                    ? "bg-red-500/20 border-red-500/30"
                    : currentStatus === "completed"
                    ? "bg-green-500/20 border-green-500/30"
                    : "bg-gradient-to-br from-primary-500/20 to-web3-500/20 border-primary-500/30"
                }`}>
                  {currentStatus === "error" ? (
                    <XCircle className="w-10 h-10 text-red-600" />
                  ) : currentStatus === "completed" ? (
                    <CheckCircle className="w-10 h-10 text-green-600" />
                  ) : (
                    <Sparkles className="w-10 h-10 text-primary-600 animate-pulse" />
                  )}
                </div>
                <h3 className="text-2xl font-bold text-gray-900">
                  {currentStatus === "error"
                    ? "Property Creation Failed"
                    : currentStatus === "completed"
                    ? "Property Created Successfully!"
                    : "Creating Property"}
                </h3>
                <p className="text-sm text-gray-600">
                  {currentStatus === "error"
                    ? error || "An error occurred during property creation"
                    : currentStatus === "completed"
                    ? "Your property is now pending admin verification"
                    : "Please wait while we process your property creation"}
                </p>
              </div>

              {/* Status Timeline with Glass Effect */}
              <div className="space-y-3">
                {/* Step 1: Uploading */}
                <div className={`flex items-center gap-4 p-4 rounded-xl border backdrop-blur-sm transition-all ${
                  currentStatus === "uploading"
                    ? "bg-primary-50/80 border-primary-300/50 shadow-lg"
                    : ["pending", "confirming", "saving_db", "completed"].includes(currentStatus || "")
                    ? "bg-green-50/80 border-green-300/50"
                    : currentStatus === "error"
                    ? "bg-red-50/80 border-red-300/50"
                    : "bg-white/60 border-white/30"
                }`}>
                  <div className="flex-shrink-0">
                    {currentStatus === "uploading" ? (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500/20 to-blue-500/20 flex items-center justify-center border border-primary-500/30">
                        <Upload className="w-6 h-6 text-primary-600 animate-pulse" />
                      </div>
                    ) : ["pending", "confirming", "saving_db", "completed"].includes(currentStatus || "") ? (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center border border-green-500/30">
                        <CheckCircle className="w-6 h-6 text-green-600" />
                      </div>
                    ) : currentStatus === "error" ? (
                      <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center border border-red-500/30">
                        <XCircle className="w-6 h-6 text-red-600" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-full border-2 border-gray-300 bg-white/60" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                      {currentStatus === "uploading" && <Database className="w-4 h-4 text-primary-600" />}
                      Uploading Files
                    </h4>
                    <p className="text-sm text-gray-600">
                      {currentStatus === "uploading"
                        ? "Uploading images to Supabase and documents to IPFS..."
                        : ["pending", "confirming", "saving_db", "completed"].includes(currentStatus || "")
                        ? "Upload complete"
                        : currentStatus === "error"
                        ? "Upload failed"
                        : "Waiting to start..."}
                    </p>
                  </div>
                  {currentStatus === "uploading" && (
                    <Loader2 className="w-5 h-5 text-primary-600 animate-spin" />
                  )}
                </div>

                {/* Step 2: Transaction Pending */}
                <div className={`flex items-center gap-4 p-4 rounded-xl border backdrop-blur-sm transition-all ${
                  currentStatus === "pending"
                    ? "bg-primary-50/80 border-primary-300/50 shadow-lg"
                    : ["confirming", "saving_db", "completed"].includes(currentStatus || "")
                    ? "bg-green-50/80 border-green-300/50"
                    : currentStatus === "error"
                    ? "bg-red-50/80 border-red-300/50"
                    : "bg-white/60 border-white/30"
                }`}>
                  <div className="flex-shrink-0">
                    {currentStatus === "pending" ? (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500/20 to-blue-500/20 flex items-center justify-center border border-primary-500/30">
                        <Wallet className="w-6 h-6 text-primary-600 animate-pulse" />
                      </div>
                    ) : ["confirming", "saving_db", "completed"].includes(currentStatus || "") ? (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center border border-green-500/30">
                        <CheckCircle className="w-6 h-6 text-green-600" />
                      </div>
                    ) : currentStatus === "error" ? (
                      <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center border border-red-500/30">
                        <XCircle className="w-6 h-6 text-red-600" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-full border-2 border-gray-300 bg-white/60" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                      {currentStatus === "pending" && <Clock className="w-4 h-4 text-primary-600" />}
                      Transaction Pending
                    </h4>
                    <p className="text-sm text-gray-600">
                      {currentStatus === "pending"
                        ? "Waiting for wallet confirmation..."
                        : ["confirming", "saving_db", "completed"].includes(currentStatus || "")
                        ? "Transaction submitted"
                        : currentStatus === "error"
                        ? "Transaction failed"
                        : "Waiting..."}
                    </p>
                  </div>
                  {currentStatus === "pending" && (
                    <Loader2 className="w-5 h-5 text-primary-600 animate-spin" />
                  )}
                </div>

                {/* Step 3: Confirming Transaction */}
                <div className={`flex items-center gap-4 p-4 rounded-xl border backdrop-blur-sm transition-all ${
                  currentStatus === "confirming"
                    ? "bg-primary-50/80 border-primary-300/50 shadow-lg"
                    : ["saving_db", "completed"].includes(currentStatus || "")
                    ? "bg-green-50/80 border-green-300/50"
                    : currentStatus === "error"
                    ? "bg-red-50/80 border-red-300/50"
                    : "bg-white/60 border-white/30"
                }`}>
                  <div className="flex-shrink-0">
                    {currentStatus === "confirming" ? (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500/20 to-blue-500/20 flex items-center justify-center border border-primary-500/30">
                        <Loader2 className="w-6 h-6 text-primary-600 animate-spin" />
                      </div>
                    ) : ["saving_db", "completed"].includes(currentStatus || "") ? (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center border border-green-500/30">
                        <CheckCircle className="w-6 h-6 text-green-600" />
                      </div>
                    ) : currentStatus === "error" ? (
                      <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center border border-red-500/30">
                        <XCircle className="w-6 h-6 text-red-600" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-full border-2 border-gray-300 bg-white/60" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                      {currentStatus === "confirming" && <Sparkles className="w-4 h-4 text-primary-600" />}
                      Confirming Transaction
                    </h4>
                    <p className="text-sm text-gray-600">
                      {currentStatus === "confirming"
                        ? "Waiting for blockchain confirmation..."
                        : ["saving_db", "completed"].includes(currentStatus || "")
                        ? "Transaction confirmed"
                        : currentStatus === "error"
                        ? "Confirmation failed"
                        : "Waiting..."}
                    </p>
                    {txHash && currentStatus === "confirming" && (
                      <a
                        href={`https://sepolia.arbiscan.io/tx/${txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:text-blue-800 mt-1 flex items-center gap-1"
                      >
                        View on Arbiscan <LinkIcon className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Step 4: Saving to Database */}
                <div className={`flex items-center gap-4 p-4 rounded-xl border backdrop-blur-sm transition-all ${
                  currentStatus === "saving_db"
                    ? "bg-primary-50/80 border-primary-300/50 shadow-lg"
                    : currentStatus === "completed"
                    ? "bg-green-50/80 border-green-300/50"
                    : currentStatus === "error"
                    ? "bg-red-50/80 border-red-300/50"
                    : "bg-white/60 border-white/30"
                }`}>
                  <div className="flex-shrink-0">
                    {currentStatus === "saving_db" ? (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500/20 to-blue-500/20 flex items-center justify-center border border-primary-500/30">
                        <Database className="w-6 h-6 text-primary-600 animate-pulse" />
                      </div>
                    ) : currentStatus === "completed" ? (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center border border-green-500/30">
                        <CheckCircle className="w-6 h-6 text-green-600" />
                      </div>
                    ) : currentStatus === "error" ? (
                      <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center border border-red-500/30">
                        <XCircle className="w-6 h-6 text-red-600" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-full border-2 border-gray-300 bg-white/60" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                      {currentStatus === "saving_db" && <FileText className="w-4 h-4 text-primary-600" />}
                      Saving to Database
                    </h4>
                    <p className="text-sm text-gray-600">
                      {currentStatus === "saving_db"
                        ? "Saving property details..."
                        : currentStatus === "completed"
                        ? "Database updated successfully"
                        : currentStatus === "error"
                        ? "Database update failed"
                        : "Waiting..."}
                    </p>
                  </div>
                  {currentStatus === "saving_db" && (
                    <Loader2 className="w-5 h-5 text-primary-600 animate-spin" />
                  )}
                </div>
              </div>

              {/* Success Message */}
              {currentStatus === "completed" && (
                <div className="flex items-center gap-3 p-4 bg-green-50/80 backdrop-blur-sm rounded-xl border border-green-200/50">
                  <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                  <p className="text-sm font-medium text-green-800">
                    Property created successfully! It's now pending admin verification.
                  </p>
                </div>
              )}

              {/* Error Message */}
              {currentStatus === "error" && error && (
                <div className="flex items-start gap-3 p-4 bg-red-50/80 backdrop-blur-sm rounded-xl border border-red-200/50">
                  <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-800">{error}</p>
                    <button
                      onClick={() => {
                        setError(null);
                        setShowStatusDialog(false);
                        const status = getCurrentStatus();
                        if (status === "completed") {
                          router.push("/seller/properties");
                        }
                      }}
                      className="mt-2 text-xs text-red-600 hover:text-red-800 underline"
                    >
                      Close and try again
                    </button>
                  </div>
                </div>
              )}

              {/* Close button */}
              {(currentStatus === "completed" || currentStatus === "error") && (
                <button
                  onClick={() => {
                    setShowStatusDialog(false);
                    if (currentStatus === "completed") {
                      router.push("/seller/properties");
                    }
                  }}
                  className="w-full px-4 py-2 bg-gradient-to-r from-primary-500 to-web3-500 text-white rounded-xl font-semibold hover:from-primary-600 hover:to-web3-600 transition-all"
                >
                  {currentStatus === "completed" ? "View Properties" : "Close"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
