import { put } from '@vercel/blob/client';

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
  const pathname = `posters/${crypto.randomUUID()}.${extension}`;
  const tokenResponse = await fetch('/api/poster-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'blob.generate-client-token',
      payload: { pathname, clientPayload: null, multipart: false },
    }),
  });
  const tokenPayload = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok) {
    throw new Error(tokenPayload.error || 'Impossible de préparer le téléversement.');
  }
  if (!tokenPayload.clientToken) throw new Error('Le serveur n’a pas fourni de jeton de téléversement.');

  const blob = await put(pathname, file, {
    access: 'public',
    token: tokenPayload.clientToken,
    contentType: file.type,
  });
  return blob.url;
}
