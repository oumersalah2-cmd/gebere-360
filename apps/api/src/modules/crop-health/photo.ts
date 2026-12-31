import sharp from 'sharp';
import { needsPhotoDetail } from '@gebere/shared';
import { AppError, BadRequestError } from '../../middleware/errorHandler';

const retake = () => new AppError('Take a clear photo of one affected leaf in daylight.', 422, 'VISION_RETAKE');

// Reject only severe lack of detail. This is a quality screen, not evidence
// that the subject is a plant. Never use it to identify a disease.
function checkDetail(data: Buffer, width: number, height: number) {
  let energy = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const edge = 4 * data[i] - data[i-1] - data[i+1] - data[i-width] - data[i+width];
      energy += edge * edge;
    }
  }
  if (energy / ((width - 2) * (height - 2)) < 10) throw retake();
}

export async function checkPhoto(url: string): Promise<void> {
  try {
    const [header, encoded] = url.split(',');
    const photo = sharp(Buffer.from(encoded, 'base64'), {limitInputPixels:16_000_000, failOn:'warning'});
    const meta = await photo.metadata();
    if (!['jpeg','png','webp'].includes(meta.format ?? '') || (meta.pages ?? 1) !== 1 ||
        header.toLowerCase().replace('image/jpg;', 'image/jpeg;') !== `data:image/${meta.format};base64`) {
      throw Error('Wrong format');
    }
    if (Math.min(meta.width ?? 0,meta.height ?? 0) < 128) throw retake();
    const {data,info} = await photo.rotate().flatten({background:'white'})
      .resize(256,256,{fit:'inside',withoutEnlargement:true}).greyscale().raw().toBuffer({resolveWithObject:true});
    if (info.width < 16 || info.height < 16 || needsPhotoDetail(data, info.width, info.height)) throw retake();
    checkDetail(data,info.width,info.height);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new BadRequestError('Choose a valid JPEG, PNG or WebP photo.');
  }
}

// Always re-encode for external processing. Never forward EXIF, GPS, comments,
// filenames, original bytes, account details, farmer location or free-text notes.
export async function providerPhoto(url: string) {
  const image = await sharp(Buffer.from(url.split(',')[1],'base64'), {limitInputPixels:16_000_000})
    .rotate().resize(1280,1280,{fit:'inside',withoutEnlargement:true})
    .flatten({background:'white'}).jpeg({quality:90}).toBuffer();
  return { mimeType:'image/jpeg', data:image.toString('base64') };
}
