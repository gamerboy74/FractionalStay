import { supabaseAdmin, supabase } from './supabase';
import { logger } from './logger';
import { isSupabaseConfigured } from './env-validator';

// Storage bucket name for property images
const PROPERTY_IMAGES_BUCKET = 'property-images';

// Maximum file size: 10MB per image (Supabase free tier allows larger, but 10MB is reasonable)
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

// Allowed image MIME types
const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif', // Modern AVIF format support
];

export interface PropertyImageUploadOptions {
  propertyName: string;
  tokenId?: number | string; // Optional tokenId for folder structure
  index?: number; // Image index for naming
}

export interface PropertyImageUploadResult {
  success: boolean;
  url?: string;
  path?: string;
  error?: string;
}

/**
 * Upload a single property image to Supabase Storage
 * @param file - The image file to upload
 * @param options - Upload options including property name and tokenId
 * @returns Upload result with public URL or error
 */
export async function uploadPropertyImage(
  file: File,
  options: PropertyImageUploadOptions
): Promise<PropertyImageUploadResult> {
  try {
    // Validate Supabase is configured
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase is not configured. Check environment variables.');
    }

    // Validate file
    if (!file || file.size === 0) {
      throw new Error('Invalid file: file is empty or missing');
    }

    // Check file size
    if (file.size > MAX_IMAGE_SIZE) {
      throw new Error(
        `File too large: ${(file.size / 1024 / 1024).toFixed(2)}MB. Maximum size is ${(MAX_IMAGE_SIZE / 1024 / 1024).toFixed(0)}MB`
      );
    }

    // Validate file type
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      throw new Error(
        `Invalid file type: ${file.type}. Allowed types: ${ALLOWED_IMAGE_TYPES.join(', ')}`
      );
    }

    // Generate file path
    const filePath = generateImagePath(file, options);
    
    logger.info('Uploading property image to Supabase Storage', {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      filePath,
      propertyName: options.propertyName,
    });

    // Get the appropriate Supabase client (admin for server-side, regular for client-side)
    const client = typeof window === 'undefined' ? supabaseAdmin : supabase;

    if (!client) {
      throw new Error('Supabase client is not available');
    }

    // Upload file to Supabase Storage
    const { data, error } = await client.storage
      .from(PROPERTY_IMAGES_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600', // Cache for 1 hour
        upsert: false, // Don't overwrite existing files
      });

    if (error) {
      logger.error('Supabase Storage upload error', error, {
        filePath,
        fileName: file.name,
      });
      throw new Error(`Failed to upload image: ${error.message}`);
    }

    // Get public URL
    const { data: urlData } = client.storage
      .from(PROPERTY_IMAGES_BUCKET)
      .getPublicUrl(filePath);

    if (!urlData?.publicUrl) {
      throw new Error('Failed to get public URL for uploaded image');
    }

    logger.info('Property image uploaded successfully', {
      filePath,
      url: urlData.publicUrl,
    });

    return {
      success: true,
      url: urlData.publicUrl,
      path: filePath,
    };
  } catch (error) {
    logger.error('Property image upload error', error, {
      fileName: file?.name,
      fileSize: file?.size,
      propertyName: options.propertyName,
    });
    return {
      success: false,
      error: (error as Error).message,
    };
  }
}

/**
 * Upload multiple property images to Supabase Storage in parallel
 * @param files - Array of image files to upload
 * @param options - Upload options including property name and tokenId
 * @returns Array of upload results
 */
export async function uploadMultiplePropertyImages(
  files: File[],
  options: PropertyImageUploadOptions & { startIndex?: number }
): Promise<{
  success: boolean;
  files?: Array<{
    filename: string;
    url: string;
    path: string;
    index: number;
  }>;
  errors?: Array<{
    filename: string;
    error: string;
    index: number;
  }>;
}> {
  try {
    logger.info('Uploading multiple property images to Supabase Storage', {
      count: files.length,
      propertyName: options.propertyName,
      startIndex: options.startIndex ?? 0,
    });

    const startIndex = options.startIndex ?? 0;

    // Upload all files in parallel
    const uploadPromises = files.map((file, arrayIndex) =>
      uploadPropertyImage(file, {
        ...options,
        index: startIndex + arrayIndex, // Use startIndex + arrayIndex for correct indexing
      }).then((result) => ({
        result,
        index: startIndex + arrayIndex,
        filename: file.name,
      }))
    );

    const results = await Promise.all(uploadPromises);

    // Separate successful and failed uploads
    const successful: Array<{
      filename: string;
      url: string;
      path: string;
      index: number;
    }> = [];
    const errors: Array<{
      filename: string;
      error: string;
      index: number;
    }> = [];

    results.forEach(({ result, index, filename }) => {
      if (result.success && result.url && result.path) {
        successful.push({
          filename,
          url: result.url,
          path: result.path,
          index,
        });
      } else {
        errors.push({
          filename,
          error: result.error || 'Unknown error',
          index,
        });
      }
    });

    logger.info('Multiple property images upload complete', {
      successful: successful.length,
      failed: errors.length,
    });

    // Return success if at least one file uploaded successfully
    return {
      success: successful.length > 0,
      files: successful.length > 0 ? successful : undefined,
      errors: errors.length > 0 ? errors : undefined,
    };
  } catch (error) {
    logger.error('Multiple property images upload error', error);
    return {
      success: false,
      errors: [
        {
          filename: 'unknown',
          error: (error as Error).message,
          index: 0,
        },
      ],
    };
  }
}

/**
 * Delete a property image from Supabase Storage
 * @param filePath - The path of the file to delete
 * @returns Success status
 */
export async function deletePropertyImage(
  filePath: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase is not configured');
    }

    const client = typeof window === 'undefined' ? supabaseAdmin : supabase;

    if (!client) {
      throw new Error('Supabase client is not available');
    }

    const { error } = await client.storage
      .from(PROPERTY_IMAGES_BUCKET)
      .remove([filePath]);

    if (error) {
      logger.error('Failed to delete property image', error, { filePath });
      throw new Error(`Failed to delete image: ${error.message}`);
    }

    logger.info('Property image deleted successfully', { filePath });
    return { success: true };
  } catch (error) {
    logger.error('Delete property image error', error, { filePath });
    return {
      success: false,
      error: (error as Error).message,
    };
  }
}

/**
 * Generate a file path for storing property images
 * Format: properties/{tokenId or propertyName}/{timestamp}-{index}-{filename}
 * @param file - The file to generate a path for
 * @param options - Upload options
 * @returns Generated file path
 */
function generateImagePath(
  file: File,
  options: PropertyImageUploadOptions
): string {
  // Sanitize property name for folder name
  const sanitizedName = options.propertyName
    .replace(/[^a-zA-Z0-9]/g, '-')
    .toLowerCase()
    .substring(0, 50);

  // Use tokenId if available, otherwise use sanitized property name
  const folderName = options.tokenId
    ? `token-${options.tokenId}`
    : sanitizedName;

  // Generate unique filename with timestamp and index
  const timestamp = Date.now();
  const index = options.index !== undefined ? options.index : 0;
  const fileExtension = file.name.split('.').pop() || 'jpg';
  const sanitizedFilename = file.name
    .replace(/[^a-zA-Z0-9.]/g, '-')
    .toLowerCase()
    .substring(0, 50);

  // If index is 0, it's the primary/hero image
  const filename =
    index === 0
      ? `${timestamp}-hero.${fileExtension}`
      : `${timestamp}-${index}-${sanitizedFilename}`;

  return `properties/${folderName}/${filename}`;
}

/**
 * Get public URL for a property image path
 * @param filePath - The storage path of the image
 * @returns Public URL or null if error
 */
export function getPropertyImageUrl(filePath: string): string | null {
  try {
    if (!isSupabaseConfigured()) {
      return null;
    }

    const client = typeof window === 'undefined' ? supabaseAdmin : supabase;

    if (!client) {
      return null;
    }

    const { data } = client.storage
      .from(PROPERTY_IMAGES_BUCKET)
      .getPublicUrl(filePath);

    return data?.publicUrl || null;
  } catch (error) {
    logger.error('Failed to get property image URL', error, { filePath });
    return null;
  }
}

