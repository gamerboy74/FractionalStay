import { NextRequest, NextResponse } from "next/server";
import FormDataNode from "form-data";
import axios from "axios";
import { DYNAMIC_ROUTE_CONFIG } from "@/lib/api-utils";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { sanitizeError, createErrorResponse } from "@/lib/api-errors";

export const runtime = "nodejs";

// Disable Next.js caching - KYC IPFS upload is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic;
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate;
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache;

const PINATA_JWT = process.env.PINATA_JWT;
const PINATA_GATEWAY =
  process.env.NEXT_PUBLIC_PINATA_GATEWAY || "gateway.pinata.cloud";

if (!PINATA_JWT) {
  logger.error("Missing PINATA_JWT env var");
}

// helper: upload a single web File (from request.formData()) to pinata via REST
async function uploadWebFileToPinata(file: File, fieldName: string) {
  // read file bytes (web File has arrayBuffer)
  const ab = await file.arrayBuffer();
  const buffer = Buffer.from(ab);

  const form = new FormDataNode();
  // append the file buffer — include filename and contentType
  form.append("file", buffer, {
    filename: file.name,
    contentType: (file as any).type || "application/octet-stream",
  });

  // optional metadata for file organization
  const meta = {
    name: `${fieldName}-${Date.now()}-${file.name}`,
    keyvalues: { field: fieldName },
  };
  form.append("pinataMetadata", JSON.stringify(meta));

  const headers = {
    Authorization: `Bearer ${PINATA_JWT}`,
    ...form.getHeaders(),
  };

  const resp = await axios.post(
    "https://api.pinata.cloud/pinning/pinFileToIPFS",
    form,
    {
      headers,
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
      timeout: 120000,
    }
  );

  return resp.data; // contains IpfsHash, PinSize, Timestamp
}

async function pinJsonToPinata(jsonObj: any) {
  const headers = {
    Authorization: `Bearer ${PINATA_JWT}`,
    "Content-Type": "application/json",
  };

  const resp = await axios.post(
    "https://api.pinata.cloud/pinning/pinJSONToIPFS",
    jsonObj,
    {
      headers,
      timeout: 60000,
    }
  );

  return resp.data; // contains IpfsHash, etc.
}

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: "UPLOAD" });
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

    if (!PINATA_JWT) {
      return createErrorResponse(
        "Missing Pinata JWT on server",
        500,
        undefined,
        "CONFIG_ERROR"
      );
    }

    const formData = await request.formData();

    // Accept files and metadata
    const idFront = formData.get("idFront") as File | null;
    const idBack = formData.get("idBack") as File | null;
    const addressProof = formData.get("addressProof") as File | null;
    const selfie = formData.get("selfie") as File | null;
    const metadataStr = formData.get("metadata") as string | null;

    logger.info("Received KYC upload request", {
      hasIdFront: !!idFront,
      hasIdBack: !!idBack,
      hasAddressProof: !!addressProof,
      hasSelfie: !!selfie,
      hasMetadata: !!metadataStr,
    });

    if (!idFront || !addressProof || !selfie || !metadataStr) {
      return NextResponse.json(
        {
          error:
            "Missing required files (idFront, addressProof, selfie, metadata)",
        },
        { status: 400 }
      );
    }

    const metadata = JSON.parse(metadataStr);

    // Upload all KYC documents in parallel
    logger.info("Uploading KYC documents in parallel", {
      hasIdFront: !!idFront,
      hasIdBack: !!idBack,
      hasAddressProof: !!addressProof,
      hasSelfie: !!selfie,
    });

    const uploadPromises: Promise<{
      name: string;
      hash: string;
      url: string;
      raw: any;
    }>[] = [];

    // ID Front (required)
    uploadPromises.push(
      uploadWebFileToPinata(idFront, "id_front").then((resp) => {
        logger.debug("ID Front uploaded", { hash: resp.IpfsHash });
        return {
          name: "id_front",
          hash: resp.IpfsHash,
          url: `https://${PINATA_GATEWAY}/ipfs/${resp.IpfsHash}`,
          raw: resp,
        };
      })
    );

    // ID Back (optional)
    if (idBack) {
      uploadPromises.push(
        uploadWebFileToPinata(idBack, "id_back").then((resp) => {
          logger.debug("ID Back uploaded", { hash: resp.IpfsHash });
          return {
            name: "id_back",
            hash: resp.IpfsHash,
            url: `https://${PINATA_GATEWAY}/ipfs/${resp.IpfsHash}`,
            raw: resp,
          };
        })
      );
    }

    // Address Proof (required)
    uploadPromises.push(
      uploadWebFileToPinata(addressProof, "address_proof").then((resp) => {
        logger.debug("Address Proof uploaded", { hash: resp.IpfsHash });
        return {
          name: "address_proof",
          hash: resp.IpfsHash,
          url: `https://${PINATA_GATEWAY}/ipfs/${resp.IpfsHash}`,
          raw: resp,
        };
      })
    );

    // Selfie (required)
    uploadPromises.push(
      uploadWebFileToPinata(selfie, "selfie").then((resp) => {
        logger.debug("Selfie uploaded", { hash: resp.IpfsHash });
        return {
          name: "selfie",
          hash: resp.IpfsHash,
          url: `https://${PINATA_GATEWAY}/ipfs/${resp.IpfsHash}`,
          raw: resp,
        };
      })
    );

    // Wait for all uploads to complete in parallel
    const uploadedFiles = await Promise.all(uploadPromises);
    logger.info("All KYC documents uploaded", { count: uploadedFiles.length });

    // Build KYC metadata JSON
    const kycMetadata = {
      wallet_address: metadata.wallet_address,
      full_name: metadata.full_name,
      id_type: metadata.id_type,
      id_number: metadata.id_number,
      address_proof_type: metadata.address_proof_type,
      uploaded_at: metadata.uploaded_at || new Date().toISOString(),
      files: uploadedFiles.map((f) => ({
        name: f.name,
        ipfs: f.hash,
        url: f.url,
      })),
    };

    // Pin metadata JSON
    logger.debug("Uploading metadata JSON...");
    const metadataUpload = await pinJsonToPinata(kycMetadata);
    logger.debug("Metadata uploaded", { hash: metadataUpload.IpfsHash });

    logger.info("KYC uploaded successfully", {
      metadataHash: metadataUpload.IpfsHash,
      fileCount: uploadedFiles.length,
    });

    return NextResponse.json({
      success: true,
      ipfsHash: metadataUpload.IpfsHash,
      metadataGateway: `https://${PINATA_GATEWAY}/ipfs/${metadataUpload.IpfsHash}`,
      files: uploadedFiles,
      rawMetadataResp: metadataUpload,
    });
  } catch (err: unknown) {
    logger.error("KYC IPFS upload error", err);
    const sanitizedError = sanitizeError(err);
    return createErrorResponse(
      "Failed to upload to IPFS",
      500,
      sanitizedError,
      "UPLOAD_ERROR"
    );
  }
}
