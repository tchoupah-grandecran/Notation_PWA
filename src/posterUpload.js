import { upload } from '@vercel/blob/client';

const MAX_POSTER_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function uploadPosterFile(file) {
  if (!file) throw new Error('Choisis une image.');
  if (!ACCEPTED_TYPES.has(file.type)) {
    throw new Error('Format non pris en charge. Utilise une image JPEG, PNG ou WebP.');
  }
  if (file.size > MAX_POSTER_SIZE) {
    throw new Error('L’image dépasse 10 Mo. Choisis une image plus légère.');
  }

  const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const blob = await upload(`posters/${crypto.randomUUID()}.${extension}`, file, {
    access: 'public',
    handleUploadUrl: '/api/poster-upload',
    contentType: file.type,
  });
  return blob.url;
}
