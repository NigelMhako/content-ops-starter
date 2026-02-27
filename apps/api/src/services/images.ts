import { createHash } from 'crypto';

import { env } from '../env';

export interface ImageService {
  signUpload(input: { type: 'meal-photo' | 'verification-document'; userId: string }): {
    timestamp: number;
    signature: string;
    apiKey: string;
    cloudName: string;
    folder: string;
    tags: string;
  };
}

const buildSignature = (params: Record<string, string | number>, apiSecret: string): string => {
  const toSign = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');

  return createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex');
};

export const cloudinaryImageService: ImageService = {
  signUpload(input) {
    const timestamp = Math.floor(Date.now() / 1000);

    const baseParams =
      input.type === 'verification-document'
        ? {
            folder: 'verification/private',
            tags: 'verification_document,private,restricted',
            type: 'authenticated',
            timestamp,
          }
        : {
            folder: 'meals/public',
            tags: 'meal_photo',
            timestamp,
          };

    const signature = buildSignature(baseParams, env.CLOUDINARY_API_SECRET);

    return {
      timestamp,
      signature,
      apiKey: env.CLOUDINARY_API_KEY,
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      folder: baseParams.folder,
      tags: baseParams.tags,
    };
  },
};
