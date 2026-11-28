import { handleUpload } from '@vercel/blob/client';
import {
  ensureOAuthSchema,
  getAccountForSession,
  getRequestOrigin,
  getSessionToken,
} from '../server/oauth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Méthode non autorisée.' });
  }

  if (req.body?.type === 'blob.generate-client-token') {
    if (!getRequestOrigin(req)) {
      return res.status(403).json({ error: 'Origine de requête non autorisée.' });
    }
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return res.status(503).json({
        error: 'Le stockage d’images Vercel Blob n’est pas configuré. Crée un stockage Blob public et ajoute son jeton BLOB_READ_WRITE_TOKEN au projet.',
      });
    }
  }

  try {
    const result = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!getRequestOrigin(req)) {
          throw new Error('Origine de requête non autorisée.');
        }
        await ensureOAuthSchema();
        const sessionToken = getSessionToken(req);
        if (!sessionToken || !(await getAccountForSession(sessionToken))) {
          throw new Error('Connecte-toi pour ajouter une affiche.');
        }
        if (!pathname.startsWith('posters/')) throw new Error('Emplacement d’image invalide.');
        return {
          access: 'public',
          addRandomSuffix: true,
          allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp'],
          maximumSizeInBytes: 10 * 1024 * 1024,
        };
      },
      onUploadCompleted: async () => {},
    });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ error: error?.message || 'Téléversement impossible.' });
  }
}
