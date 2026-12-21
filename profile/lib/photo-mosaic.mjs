import sharp from 'sharp';

/**
 * Crop the user's portrait to a crisp square (attention-centered) and return
 * a self-contained base64 JPEG data URI for embedding inside SVG <image>.
 */
export async function extractColorAvatarDataUri(photoPath, size = 320) {
  const buf = await sharp(photoPath)
    .resize(size, size, {
      fit: 'cover',
      position: sharp.strategy.attention,
    })
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();

  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}
