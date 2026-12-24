import { logger } from "./logger";

// Upload a single file to IPFS with timeout
export interface FileUploadOptions {
  propertyName?: string;
  fileType?: string;
  index?: number;
  groupId?: string;
}

export async function uploadFileToIPFS(
  file: File,
  options?: FileUploadOptions
): Promise<{
  success: boolean;
  ipfsHash?: string;
  ipfsUrl?: string;
  gatewayUrl?: string;
  error?: string;
}> {
  try {
    // Validate file
    if (!file || file.size === 0) {
      throw new Error("Invalid file: file is empty or missing");
    }

    // Check file size (max 50MB)
    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      throw new Error(`File too large: ${(file.size / 1024 / 1024).toFixed(2)}MB. Maximum size is 50MB`);
    }

    const formData = new FormData();
    formData.append("file", file);
    
    // Add optional metadata
    if (options?.propertyName) {
      formData.append("propertyName", options.propertyName);
    }
    if (options?.fileType) {
      formData.append("fileType", options.fileType);
    }
    if (options?.index !== undefined) {
      formData.append("index", options.index.toString());
    }
    if (options?.groupId) {
      formData.append("groupId", options.groupId);
    }

    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 minute timeout

    try {
      const response = await fetch("/api/ipfs/upload", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Upload failed" }));
        throw new Error(errorData.error || `Upload failed: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      if (fetchError.name === 'AbortError') {
        throw new Error("Upload timeout: File upload took too long. Please try again with a smaller file.");
      }
      throw fetchError;
    }
  } catch (error) {
    logger.error("IPFS upload error", error, { fileName: file?.name, fileSize: file?.size });
    return {
      success: false,
      error: (error as Error).message,
    };
  }
}

// Upload multiple files to IPFS with timeout
export interface MultipleFilesUploadOptions {
  propertyName?: string;
  fileType?: string;
  groupId?: string;
}

export async function uploadMultipleFilesToIPFS(
  files: File[],
  options?: MultipleFilesUploadOptions
): Promise<{
  success: boolean;
  files?: Array<{
    filename: string;
    ipfsHash: string;
    ipfsUrl: string;
    gatewayUrl: string;
  }>;
  error?: string;
}> {
  try {
    // Validate files
    if (!files || files.length === 0) {
      throw new Error("No files provided");
    }

    // Validate each file
    const maxSize = 50 * 1024 * 1024; // 50MB per file
    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    const maxTotalSize = 500 * 1024 * 1024; // 500MB total

    for (const file of files) {
      if (file.size === 0) {
        throw new Error(`File ${file.name} is empty`);
      }
      if (file.size > maxSize) {
        throw new Error(`File ${file.name} is too large: ${(file.size / 1024 / 1024).toFixed(2)}MB. Maximum size is 50MB per file`);
      }
    }

    if (totalSize > maxTotalSize) {
      throw new Error(`Total file size too large: ${(totalSize / 1024 / 1024).toFixed(2)}MB. Maximum total size is 500MB`);
    }

    const formData = new FormData();
    files.forEach((file) => {
      formData.append("files", file);
    });
    
    // Add optional metadata
    if (options?.propertyName) {
      formData.append("propertyName", options.propertyName);
    }
    if (options?.fileType) {
      formData.append("fileType", options.fileType);
    }
    if (options?.groupId) {
      formData.append("groupId", options.groupId);
    }

    // Create abort controller for timeout (longer for multiple files)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout for multiple files

    try {
      const response = await fetch("/api/ipfs/upload", {
        method: "PUT",
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Upload failed" }));
        throw new Error(errorData.error || `Upload failed: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      if (fetchError.name === 'AbortError') {
        throw new Error("Upload timeout: File upload took too long. Please try again with fewer or smaller files.");
      }
      throw fetchError;
    }
  } catch (error) {
    logger.error("Multiple IPFS upload error", error, { fileCount: files?.length });
    return {
      success: false,
      error: (error as Error).message,
    };
  }
}

// Upload JSON metadata to IPFS with timeout
export async function uploadJSONToIPFS(data: any): Promise<{
  success: boolean;
  ipfsHash?: string;
  ipfsUrl?: string;
  gatewayUrl?: string;
  error?: string;
}> {
  try {
    // Validate data
    if (!data) {
      throw new Error("No data provided");
    }

    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 1 minute timeout for JSON

    try {
      const response = await fetch("/api/ipfs/upload", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Upload failed" }));
        throw new Error(errorData.error || `Upload failed: ${response.status}`);
      }

      const result = await response.json();
      return result;
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      if (fetchError.name === 'AbortError') {
        throw new Error("Upload timeout: Metadata upload took too long. Please try again.");
      }
      throw fetchError;
    }
  } catch (error) {
    logger.error("JSON IPFS upload error", error);
    return {
      success: false,
      error: (error as Error).message,
    };
  }
}

// Get IPFS content via gateway URL
export function getIPFSUrl(ipfsHash: string, gateway?: string): string {
  const defaultGateway =
    process.env.NEXT_PUBLIC_PINATA_GATEWAY || "gateway.pinata.cloud";
  const selectedGateway = gateway || defaultGateway;

  // Remove ipfs:// prefix if present
  const hash = ipfsHash.replace("ipfs://", "");

  return `https://${selectedGateway}/ipfs/${hash}`;
}

/**
 * @deprecated This function is deprecated. Use the API route /api/property/upload-metadata instead.
 * Property images should now be uploaded to Supabase Storage, not IPFS.
 * This function is kept for backward compatibility but should not be used for new property uploads.
 * 
 * Upload property documents to IPFS (documents only, not images)
 * Note: Property images should be uploaded via Supabase Storage using uploadPropertyImages from supabase-storage.ts
 */
export async function uploadPropertyDocuments(data: {
  images: File[]; // @deprecated - images should be uploaded to Supabase Storage, not IPFS
  titleDeed?: File;
  valuationReport?: File;
  taxClearance?: File;
  propertyData: any;
}): Promise<{
  success: boolean;
  metadataHash?: string;
  metadataUrl?: string;
  error?: string;
}> {
  try {
    // Extract property name for file naming
    const propertyName = data.propertyData?.name || "property";
    const groupId = process.env.NEXT_PUBLIC_PINATA_GROUP_ID || "888c0f02-952a-4c45-97a9-4d67036df61c";

    logger.warn("⚠️ uploadPropertyDocuments is deprecated. Use /api/property/upload-metadata for hybrid storage (Supabase + IPFS)");

    logger.info("📤 Starting property documents upload to IPFS", {
      propertyName,
      hasTitleDeed: !!data.titleDeed,
      hasValuationReport: !!data.valuationReport,
      hasTaxClearance: !!data.taxClearance,
      groupId,
      note: "Property images should be uploaded to Supabase Storage, not IPFS",
    });

    // Note: Images are still supported for backward compatibility but should use Supabase Storage
    // Upload images to IPFS if provided (deprecated)
    let imageUrls: string[] = [];
    if (data.images && data.images.length > 0) {
      logger.warn("⚠️ Uploading images to IPFS is deprecated. Consider using Supabase Storage instead.");
      logger.info("📤 Uploading images to IPFS (deprecated)...");
      const imageUploads = await uploadMultipleFilesToIPFS(data.images, {
        propertyName,
        fileType: "image",
        groupId,
      });
      if (imageUploads.success && imageUploads.files) {
        imageUrls = imageUploads.files.map((f) => f.ipfsUrl);
        logger.info("✅ Images uploaded to IPFS (deprecated)", { count: imageUploads.files.length });
      }
    }

    // 2. Upload documents in parallel (not sequential) with property context
    const documents: any = {};
    const documentUploads: Promise<void>[] = [];

    if (data.titleDeed) {
      documentUploads.push(
        uploadFileToIPFS(data.titleDeed, {
          propertyName,
          fileType: "title-deed",
          groupId,
        }).then((result) => {
          if (result.success) {
            documents.titleDeed = result.ipfsUrl;
            logger.info("✅ Title deed uploaded");
          } else {
            logger.warn("⚠️ Title deed upload failed", { error: result.error });
          }
        })
      );
    }

    if (data.valuationReport) {
      documentUploads.push(
        uploadFileToIPFS(data.valuationReport, {
          propertyName,
          fileType: "valuation-report",
          groupId,
        }).then((result) => {
          if (result.success) {
            documents.valuationReport = result.ipfsUrl;
            logger.info("✅ Valuation report uploaded");
          } else {
            logger.warn("⚠️ Valuation report upload failed", { error: result.error });
          }
        })
      );
    }

    if (data.taxClearance) {
      documentUploads.push(
        uploadFileToIPFS(data.taxClearance, {
          propertyName,
          fileType: "tax-clearance",
          groupId,
        }).then((result) => {
          if (result.success) {
            documents.taxClearance = result.ipfsUrl;
            logger.info("✅ Tax clearance uploaded");
          } else {
            logger.warn("⚠️ Tax clearance upload failed", { error: result.error });
          }
        })
      );
    }

    // Wait for all document uploads to complete in parallel
    if (documentUploads.length > 0) {
      logger.info("📤 Uploading documents in parallel...");
      await Promise.all(documentUploads);
      logger.info("✅ All documents uploaded");
    }

    // 3. Create metadata JSON
    const metadata = {
      ...data.propertyData,
      images: imageUrls, // IPFS URLs (deprecated - should use Supabase URLs)
      documents,
      uploadedAt: new Date().toISOString(),
    };

    // 4. Upload metadata JSON
    logger.info("📤 Uploading metadata...");
    const metadataUpload = await uploadJSONToIPFS(metadata);
    if (!metadataUpload.success) {
      throw new Error(metadataUpload.error || "Failed to upload metadata");
    }
    logger.info("✅ Metadata uploaded", { metadataUrl: metadataUpload.ipfsUrl });

    return {
      success: true,
      metadataHash: metadataUpload.ipfsHash,
      metadataUrl: metadataUpload.ipfsUrl,
    };
  } catch (error) {
    logger.error("❌ Property documents upload error", error);
    return {
      success: false,
      error: (error as Error).message,
    };
  }
}

// Upload KYC documents
export async function uploadKYCDocuments(data: {
  idFront?: File;
  idBack?: File;
  addressProof?: File;
  selfie?: File;
  kycData: any;
}): Promise<{
  success: boolean;
  documentHash?: string;
  documentUrl?: string;
  error?: string;
}> {
  try {
    logger.info("📤 Starting KYC documents upload", {
      hasIdFront: !!data.idFront,
      hasIdBack: !!data.idBack,
      hasAddressProof: !!data.addressProof,
      hasSelfie: !!data.selfie,
    });

    const documents: any = {};
    const documentUploads: Promise<void>[] = [];

    // Upload all KYC documents in parallel
    if (data.idFront) {
      documentUploads.push(
        uploadFileToIPFS(data.idFront).then((result) => {
          if (result.success) {
            documents.idFront = result.ipfsUrl;
            logger.info("✅ ID Front uploaded");
          } else {
            logger.warn("⚠️ ID Front upload failed", { error: result.error });
          }
        })
      );
    }

    if (data.idBack) {
      documentUploads.push(
        uploadFileToIPFS(data.idBack).then((result) => {
          if (result.success) {
            documents.idBack = result.ipfsUrl;
            logger.info("✅ ID Back uploaded");
          } else {
            logger.warn("⚠️ ID Back upload failed", { error: result.error });
          }
        })
      );
    }

    if (data.addressProof) {
      documentUploads.push(
        uploadFileToIPFS(data.addressProof).then((result) => {
          if (result.success) {
            documents.addressProof = result.ipfsUrl;
            logger.info("✅ Address Proof uploaded");
          } else {
            logger.warn("⚠️ Address Proof upload failed", { error: result.error });
          }
        })
      );
    }

    if (data.selfie) {
      documentUploads.push(
        uploadFileToIPFS(data.selfie).then((result) => {
          if (result.success) {
            documents.selfie = result.ipfsUrl;
            logger.info("✅ Selfie uploaded");
          } else {
            logger.warn("⚠️ Selfie upload failed", { error: result.error });
          }
        })
      );
    }

    // Wait for all document uploads to complete in parallel
    if (documentUploads.length > 0) {
      logger.info("📤 Uploading KYC documents in parallel...");
      await Promise.all(documentUploads);
      logger.info("✅ All KYC documents uploaded");
    }

    // Create KYC metadata JSON
    const kycMetadata = {
      ...data.kycData,
      documents,
      submittedAt: new Date().toISOString(),
    };

    // Upload metadata
    logger.info("📤 Uploading KYC metadata...");
    const metadataUpload = await uploadJSONToIPFS(kycMetadata);
    if (!metadataUpload.success) {
      throw new Error(metadataUpload.error || "Failed to upload KYC metadata");
    }
    logger.info("✅ KYC metadata uploaded", { metadataUrl: metadataUpload.ipfsUrl });

    return {
      success: true,
      documentHash: metadataUpload.ipfsHash,
      documentUrl: metadataUpload.ipfsUrl,
    };
  } catch (error) {
    logger.error("❌ KYC documents upload error", error);
    return {
      success: false,
      error: (error as Error).message,
    };
  }
}

/**
 * Upload SBT metadata to IPFS
 * Creates a metadata JSON for Soulbound Token with verification details
 */
export async function uploadSBTMetadata(data: {
  walletAddress: string;
  name: string;
  email: string;
  verifiedAt: string;
  provider: string;
  proofHash: string;
}): Promise<{
  success: boolean;
  ipfsHash?: string;
  ipfsUrl?: string;
  gatewayUrl?: string;
  error?: string;
}> {
  try {
    // Create SBT metadata JSON following ERC721 metadata standard
    const metadata = {
      name: `FractionalStay Identity - ${data.name}`,
      description: `ZK-KYC Verified Identity Soulbound Token for ${data.walletAddress}`,
      image: "ipfs://QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG", // Placeholder image
      external_url: `https://fractionalstay.com/explorer/${data.walletAddress}`,
      attributes: [
        {
          trait_type: "Verification Status",
          value: "ZK-KYC Verified",
        },
        {
          trait_type: "Verification Provider",
          value: data.provider,
        },
        {
          trait_type: "Verified At",
          value: data.verifiedAt,
        },
        {
          trait_type: "Proof Hash",
          value: data.proofHash,
        },
        {
          trait_type: "Identity Type",
          value: "Soulbound Token (Non-transferable)",
        },
      ],
      properties: {
        walletAddress: data.walletAddress,
        name: data.name,
        email: data.email,
        verifiedAt: data.verifiedAt,
        provider: data.provider,
        proofHash: data.proofHash,
      },
    };

    // Upload to IPFS
    const uploadResult = await uploadJSONToIPFS(metadata);

    return uploadResult;
  } catch (error) {
    logger.error("SBT metadata upload error", error);
    return {
      success: false,
      error: (error as Error).message,
    };
  }
}
