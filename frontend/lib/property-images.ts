/**
 * Property Image Helpers
 * Utilities for extracting title images and interior images from property data
 * Handles both new structure (titleImage + interiorImages) and legacy (images array)
 */

import { getImageUrl } from './image-urls';

export interface PropertyImageData {
  titleImage: string | null; // Title/hero image URL
  interiorImages: string[]; // Array of interior image URLs
  allImages: string[]; // All images combined: [titleImage, ...interiorImages]
}

/**
 * Extract title image and interior images from property metadata
 * Supports both new structure (titleImage + interiorImages) and legacy (images array)
 */
export function extractPropertyImages(property: {
  images?: string[];
  metadata?: {
    titleImage?: string;
    interiorImages?: string[];
    images?: string[];
    image?: string; // Primary image field (ERC1155 standard)
  };
}): PropertyImageData {
  // Check for new structure first (titleImage + interiorImages)
  if (property.metadata?.titleImage) {
    const titleImage = getImageUrl(property.metadata.titleImage);
    const interiorImages = (property.metadata.interiorImages || []).map(img => getImageUrl(img)).filter((url): url is string => url !== null && url !== '');
    
    return {
      titleImage,
      interiorImages,
      allImages: titleImage ? [titleImage, ...interiorImages] : interiorImages,
    };
  }

  // Fallback to metadata.images array
  if (property.metadata?.images && property.metadata.images.length > 0) {
    const allImages = property.metadata.images.map(img => getImageUrl(img)).filter((url): url is string => url !== null && url !== '');
    return {
      titleImage: allImages[0] || null,
      interiorImages: allImages.slice(1),
      allImages,
    };
  }

  // Fallback to metadata.image (primary image field)
  if (property.metadata?.image) {
    const titleImage = getImageUrl(property.metadata.image);
    return {
      titleImage,
      interiorImages: [],
      allImages: titleImage ? [titleImage] : [],
    };
  }

  // Fallback to property.images array (database field)
  if (property.images && property.images.length > 0) {
    const allImages = property.images.map(img => getImageUrl(img)).filter((url): url is string => url !== null && url !== '');
    return {
      titleImage: allImages[0] || null,
      interiorImages: allImages.slice(1),
      allImages,
    };
  }

  // No images found
  return {
    titleImage: null,
    interiorImages: [],
    allImages: [],
  };
}

/**
 * Get title image URL for property cards/listings
 * Returns the title image or falls back to first image
 */
export function getPropertyTitleImage(property: {
  images?: string[];
  metadata?: {
    titleImage?: string;
    images?: string[];
    image?: string;
  };
}): string | null {
  const imageData = extractPropertyImages(property);
  return imageData.titleImage;
}

/**
 * Get all images for property (title + interiors)
 * Useful for galleries or when you need all images
 */
export function getPropertyAllImages(property: {
  images?: string[];
  metadata?: {
    titleImage?: string;
    interiorImages?: string[];
    images?: string[];
    image?: string;
  };
}): string[] {
  const imageData = extractPropertyImages(property);
  return imageData.allImages;
}

