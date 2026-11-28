# Notation Ciné

Application React/Vite déployée sur Vercel. Les routes `api/` gèrent notamment la session OAuth Google et nécessitent le runtime Vercel.

## Développement local

1. Installer les dépendances avec `npm install`.
2. Se connecter une fois au compte Vercel depuis ce dossier avec `npx vercel login`, puis associer le projet avec `npx vercel link`.
3. Dans Vercel, configurer les variables d'environnement **Development** nécessaires à l'authentification et à l'application, puis lancer `npm run dev:vercel`.
4. Ouvrir `http://localhost:5173`.

`npm run dev:vercel` lance Vercel localement pour que les routes `/api/*` fonctionnent en même temps que l'interface Vite. Vercel CLI récupère les variables Development du projet. Les identifiants Google doivent autoriser `http://localhost:5173` parmi les origines JavaScript. `npm run dev` lance Vite seul, sans les routes `/api/*`.

Variables serveur requises en Development : `DATABASE_URL` (ou, en secours, `POSTGRES_URL`), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` et `OAUTH_TOKEN_ENCRYPTION_KEY`. `DATABASE_URL` est la source Neon prioritaire pour l’authentification et les données communautaires. L'interface utilise aussi `VITE_GOOGLE_CLIENT_ID` et `VITE_TMDB_API_KEY`. Utiliser une base Neon de développement distincte de la production afin que les essais locaux ne modifient pas les sessions de production.

Pour les affiches personnalisées, créer un stockage **Vercel Blob public** dans le projet Vercel et le connecter aux environnements utilisés (Production et Development si nécessaire). Vercel fournit alors `BLOB_READ_WRITE_TOKEN`, requis par la route de téléversement. En local, synchroniser les variables Development du projet puis redémarrer le serveur. Les images sont téléversées dans `posters/`, et leur URL publique est enregistrée dans la colonne Affiche du tableur. Les formats acceptés sont JPEG, PNG et WebP, jusqu’à 10 Mo par image.

## Vérifications

- `npm run lint`
- `npm run build`
