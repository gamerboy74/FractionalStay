import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';
import FormData from 'form-data';
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/rate-limit';
import { sanitizeError, createErrorResponse } from '@/lib/api-errors';
import { supabaseAdmin } from '@/lib/supabase';
import { uploadMultiplePropertyImages } from '@/lib/supabase-storage';
import { isSupabaseConfigured } from '@/lib/env-validator';

// Disable Next.js caching - metadata upload is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic;
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate;
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache;

// Pinata configuration
const PINATA_JWT = process.env.PINATA_JWT!;
const PINATA_GATEWAY = process.env.NEXT_PUBLIC_PINATA_GATEWAY || 'gateway.pinata.cloud';

// Helper: Upload file to Pinata IPFS
async function uploadFileToPinata(
  file: File,
  metadata: {
    name: string;
    keyvalues: Record<string, string>;
  }
): Promise<{ IpfsHash: string }> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const form = new FormData();
  
  form.append('file', buffer, {
    filename: file.name,
    contentType: file.type || 'application/octet-stream',
  });
  
  form.append('pinataMetadata', JSON.stringify({
    name: metadata.name,
    keyvalues: metadata.keyvalues,
  }));
  
  const res = await axios.post(
    'https://api.pinata.cloud/pinning/pinFileToIPFS',
    form,
    {
      headers: {
        Authorization: `Bearer ${PINATA_JWT}`,
        ...form.getHeaders(),
      },
    }
  );
  
  return { IpfsHash: res.data.IpfsHash };
}

// Helper: Upload JSON to Pinata IPFS
async function uploadJsonToPinata(
  jsonObj: any,
  metadata: {
    name: string;
    keyvalues: Record<string, string>;
  }
): Promise<{ IpfsHash: string }> {
  const body = {
    pinataContent: jsonObj,
    pinataMetadata: {
      name: metadata.name,
      keyvalues: metadata.keyvalues,
    },
    pinataOptions: {
      cidVersion: 1,
    },
  };
  
  const res = await axios.post(
    'https://api.pinata.cloud/pinning/pinJSONToIPFS',
    body,
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${PINATA_JWT}`,
      },
    }
  );
  
  return { IpfsHash: res.data.IpfsHash };
}

interface PropertyMetadata {
  name: string;
  description: string;
  location: string;
  propertyType: string;
  totalShares: number;
  pricePerShare: number;
  expectedReturn: number;
  image: string; // Title/hero image URL (Supabase Storage URL - ERC1155/ERC721 standard - required)
  titleImage: string; // Title/hero image URL (explicit field for clarity)
  interiorImages: string[]; // Interior images array - Supabase Storage URLs (shown in property details)
  images: string[]; // All images array (backward compatibility: [titleImage, ...interiorImages])
  documents: {
    titleDeed?: string; // IPFS URL (ipfs://...)
    valuationReport?: string; // IPFS URL (ipfs://...)
    legalDocuments?: string; // IPFS URL (ipfs://...)
  };
  amenities: string[];
  propertyDetails: {
    bedrooms?: number;
    bathrooms?: number;
    area?: number;
    yearBuilt?: number;
  };
  createdAt: string;
  seller: string;
}

/**
 * POST /api/property/upload-metadata
 * Hybrid storage property metadata upload flow:
 * 1. Upload property images to Supabase Storage (editable, fast CDN)
 * 2. Upload documents to Pinata/IPFS (immutable, blockchain-proof)
 * 3. Create metadata JSON with Supabase URLs for images and IPFS URLs for documents
 * 4. Upload metadata JSON to IPFS
 * 5. Return metadataUri for contract call
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'UPLOAD' });
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { 
          error: 'Too many requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000)
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.reset.toString(),
            'Retry-After': Math.ceil((rateLimitResult.reset - Date.now()) / 1000).toString(),
          }
        }
      )
    }

    if (!PINATA_JWT) {
      return createErrorResponse('Missing Pinata JWT on server', 500, undefined, 'CONFIG_ERROR');
    }

    const formData = await request.formData();
    
    // Extract text fields
    const name = formData.get('name') as string;
    const description = formData.get('description') as string;
    const location = formData.get('location') as string;
    const propertyType = formData.get('propertyType') as string;
    const totalShares = parseInt(formData.get('totalShares') as string);
    const pricePerShare = parseFloat(formData.get('pricePerShare') as string);
    const expectedReturn = parseFloat(formData.get('expectedReturn') as string);
    const amenities = JSON.parse(formData.get('amenities') as string || '[]');
    const propertyDetails = JSON.parse(formData.get('propertyDetails') as string || '{}');
    const seller = formData.get('seller') as string;

    // Extract files
    const titleImage = formData.get('titleImage') as File | null;
    const interiorImages = formData.getAll('interiorImages') as File[];
    const propertyImages = formData.getAll('propertyImages') as File[]; // Fallback for backward compatibility
    const titleDeed = formData.get('titleDeed') as File | null;
    const valuationReport = formData.get('valuationReport') as File | null;
    const legalDocuments = formData.get('legalDocuments') as File | null;

    // Determine title image and interior images
    // New structure: titleImage + interiorImages
    // Fallback: use first image as title, rest as interiors (backward compatibility)
    const finalTitleImage = titleImage || (propertyImages.length > 0 ? propertyImages[0] : null);
    const finalInteriorImages = interiorImages.length > 0 
      ? interiorImages 
      : (propertyImages.length > 1 ? propertyImages.slice(1) : []);

    logger.info('Starting hybrid storage upload for property', {
      name,
      hasTitleImage: !!finalTitleImage,
      interiorImagesCount: finalInteriorImages.length,
      hasTitleDeed: !!titleDeed,
      hasValuationReport: !!valuationReport,
      hasLegalDocuments: !!legalDocuments
    });

    // ===== STEP 1: Upload Title Image and Interior Images to Supabase Storage =====
    
    // Validate Supabase is configured
    if (!isSupabaseConfigured() || !supabaseAdmin) {
      return createErrorResponse(
        'Supabase Storage is not configured. Cannot upload property images.',
        500,
        undefined,
        'CONFIG_ERROR'
      );
    }

    // Validate title image exists
    if (!finalTitleImage) {
      throw new Error('Title image is required');
    }

    // ===== STEP 1: Upload Images and Documents in Parallel =====
    // Images go to Supabase, documents go to Pinata/IPFS - they can upload simultaneously!
    logger.info('Starting parallel uploads: images to Supabase, documents to Pinata/IPFS', {
      titleImage: !!finalTitleImage,
      interiorImagesCount: finalInteriorImages.length,
      hasTitleDeed: !!titleDeed,
      hasValuationReport: !!valuationReport,
      hasLegalDocuments: !!legalDocuments
    });

    // Prepare document upload promises (they run independently)
    const documents: PropertyMetadata['documents'] = {};
    const documentHashes: { [key: string]: string } = {};
    const documentUploadPromises: Promise<void>[] = [];

    if (titleDeed) {
      documentUploadPromises.push(
        uploadFileToPinata(titleDeed, {
          name: `${name.replace(/\s+/g, '-')}-title-deed`,
          keyvalues: {
            propertyName: name,
            fileType: 'title-deed',
          },
        }).then((upload) => {
          documents.titleDeed = `ipfs://${upload.IpfsHash}`;
          documentHashes.titleDeed = upload.IpfsHash;
          logger.info('Title deed uploaded to IPFS', { hash: upload.IpfsHash });
        }).catch((error) => {
          logger.error('Failed to upload title deed', error);
          throw new Error(`Failed to upload title deed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        })
      );
    }

    if (valuationReport) {
      documentUploadPromises.push(
        uploadFileToPinata(valuationReport, {
          name: `${name.replace(/\s+/g, '-')}-valuation-report`,
          keyvalues: {
            propertyName: name,
            fileType: 'valuation-report',
          },
        }).then((upload) => {
          documents.valuationReport = `ipfs://${upload.IpfsHash}`;
          documentHashes.valuationReport = upload.IpfsHash;
          logger.info('Valuation report uploaded to IPFS', { hash: upload.IpfsHash });
        }).catch((error) => {
          logger.error('Failed to upload valuation report', error);
          throw new Error(`Failed to upload valuation report: ${error instanceof Error ? error.message : 'Unknown error'}`);
        })
      );
    }

    if (legalDocuments) {
      documentUploadPromises.push(
        uploadFileToPinata(legalDocuments, {
          name: `${name.replace(/\s+/g, '-')}-legal-documents`,
          keyvalues: {
            propertyName: name,
            fileType: 'legal-documents',
          },
        }).then((upload) => {
          documents.legalDocuments = `ipfs://${upload.IpfsHash}`;
          documentHashes.legalDocuments = upload.IpfsHash;
          logger.info('Legal documents uploaded to IPFS', { hash: upload.IpfsHash });
        }).catch((error) => {
          logger.error('Failed to upload legal documents', error);
          throw new Error(`Failed to upload legal documents: ${error instanceof Error ? error.message : 'Unknown error'}`);
        })
      );
    }

    // Upload images and documents in parallel
    const [imageUploadResults, documentUploadResults] = await Promise.allSettled([
      // Upload title image and interior images in parallel
      Promise.all([
        // Upload title image
        uploadMultiplePropertyImages([finalTitleImage], {
          propertyName: name,
          startIndex: 0,
        }),
        // Upload interior images in parallel (if any)
        finalInteriorImages.length > 0
          ? uploadMultiplePropertyImages(finalInteriorImages, {
              propertyName: name,
              startIndex: 1,
            })
          : Promise.resolve({ success: true, files: [] }),
      ]),
      // Upload documents in parallel (if any)
      documentUploadPromises.length > 0
        ? Promise.all(documentUploadPromises)
        : Promise.resolve([]),
    ]);

    // Process image upload results
    if (imageUploadResults.status === 'rejected') {
      logger.error('Image upload failed', imageUploadResults.reason);
      throw new Error(`Failed to upload images: ${imageUploadResults.reason instanceof Error ? imageUploadResults.reason.message : 'Unknown error'}`);
    }

    const [titleImageResult, interiorImagesResult] = imageUploadResults.value;

    // Validate title image upload (must succeed)
    if (!titleImageResult.success || !titleImageResult.files || titleImageResult.files.length === 0) {
      const errorMessage = titleImageResult.errors?.[0]?.error || 'Failed to upload title image';
      logger.error('Title image upload failed', { errors: titleImageResult.errors });
      throw new Error(`Failed to upload title image: ${errorMessage}`);
    }

    const titleImageUrl = titleImageResult.files[0].url;
    logger.info('Title image uploaded successfully to Supabase', { url: titleImageUrl });

    // Extract interior image URLs
    let sortedInteriorImageUrls: string[] = [];
    if (interiorImagesResult.success && interiorImagesResult.files && interiorImagesResult.files.length > 0) {
      const sortedInteriorImages = interiorImagesResult.files.sort((a, b) => a.index - b.index);
      sortedInteriorImageUrls = sortedInteriorImages.map(img => img.url);
      logger.info('Interior images uploaded successfully to Supabase', { count: sortedInteriorImageUrls.length });
    } else if (finalInteriorImages.length > 0) {
      const errors = 'errors' in interiorImagesResult ? interiorImagesResult.errors || [] : [];
      logger.warn('Some interior images failed to upload', { errors });
      // Don't fail the whole upload if interior images fail
    }

    // Process document upload results
    if (documentUploadResults.status === 'rejected') {
      logger.error('Document upload failed', documentUploadResults.reason);
      throw new Error(`Failed to upload documents: ${documentUploadResults.reason instanceof Error ? documentUploadResults.reason.message : 'Unknown error'}`);
    }

    if (documentUploadPromises.length > 0) {
      logger.info('All documents uploaded successfully to IPFS', { count: documentUploadPromises.length });
    }

    logger.info('All uploads complete (images to Supabase, documents to IPFS)', {
      titleImage: !!titleImageUrl,
      interiorImagesCount: sortedInteriorImageUrls.length,
      documentsCount: Object.keys(documents).length
    });

    // Combine all images for backward compatibility: [titleImage, ...interiorImages]
    const allImageUrls = [titleImageUrl, ...sortedInteriorImageUrls];

    // ===== STEP 3: Create Metadata JSON =====
    const metadata: PropertyMetadata = {
      name,
      description,
      location,
      propertyType,
      totalShares,
      pricePerShare,
      expectedReturn,
      image: titleImageUrl, // Primary image (ERC1155/ERC721 standard - required by marketplaces/explorers)
      titleImage: titleImageUrl, // Explicit title/hero image
      interiorImages: sortedInteriorImageUrls, // Interior images array
      images: allImageUrls, // All images array (backward compatibility: [titleImage, ...interiorImages])
      documents,
      amenities,
      propertyDetails,
      createdAt: new Date().toISOString(),
      seller,
    };

    // ===== STEP 4: Upload Metadata JSON to IPFS =====
    try {
      const metadataUpload = await uploadJsonToPinata(metadata, {
          name: `${name.replace(/\s+/g, '-')}-metadata`,
          keyvalues: {
            propertyName: name,
            seller,
            fileType: 'property-metadata',
          },
      });

      const metadataUri = `ipfs://${metadataUpload.IpfsHash}`;
      logger.info('Metadata JSON uploaded', { hash: metadataUpload.IpfsHash });
      logger.info('IPFS upload complete', { propertyName: name });

      // ===== STEP 5: Return Response =====
      return NextResponse.json({
        success: true,
        metadataUri,
        metadataHash: metadataUpload.IpfsHash,
        titleImageUrl, // Title/hero image URL
        interiorImageUrls: sortedInteriorImageUrls, // Interior images URLs
        imageUrls: allImageUrls, // All images (backward compatibility)
        documentHashes, // IPFS hashes for documents
        // Gateway URLs for preview/verification
        gateway: {
          metadata: `https://${PINATA_GATEWAY}/ipfs/${metadataUpload.IpfsHash}`,
          titleImage: titleImageUrl, // Title image
          interiorImages: sortedInteriorImageUrls, // Interior images
          images: allImageUrls, // All images (backward compatibility)
          documents: Object.entries(documentHashes).reduce((acc, [key, hash]) => ({
            ...acc,
            [key]: `https://${PINATA_GATEWAY}/ipfs/${hash}`,
          }), {}),
        },
      });

    } catch (error) {
      logger.error('Failed to upload metadata JSON', error);
      throw new Error(`Failed to upload metadata JSON: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

  } catch (error: unknown) {
    logger.error('Property metadata upload error', error);
    const sanitizedError = sanitizeError(error, true); // Include details for debugging
    const errorMessage = error instanceof Error ? error.message : 'Failed to upload property metadata';
    return createErrorResponse(
      errorMessage || 'Failed to upload property metadata',
      500,
      sanitizedError,
      'UPLOAD_ERROR'
    );
  }
}
