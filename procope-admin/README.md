# PROCOPE Admin — console autonome

Frontend d’administration **Vite + React + Tailwind CSS**, indépendant du site public et de `procope-api/`. Destiné au déploiement Vercel (`console-procope.vercel.app`).

L’interface reprend le back-office PHP existant : mêmes couleurs (`brand.navy` `#062a4d`, `brand.orange` `#f5a623`, `brand.blue` `#06A3DA`), même sidebar, mêmes cartes, tableaux, formulaires et badges.

## Prérequis

- Node.js 18+
- npm

## Installation et build

```bash
cd procope-admin
cp .env.example .env   # optionnel en local
npm install
npm run build
```

Développement :

```bash
npm run dev
```

Prévisualisation du build :

```bash
npm run preview
```

## Variables d’environnement

| Variable | Défaut | Rôle |
|----------|--------|------|
| `VITE_API_BASE_URL` | `https://procope.grosbit.com` | URL de l’API PHP, sans slash final. |

Sur Vercel : Project Settings → Environment Variables → `VITE_API_BASE_URL`.

Le fichier `vercel.json` réécrit les routes applicatives vers `/index.html` (SPA). Les fichiers PWA (`/manifest.webmanifest`, `/sw.js`, `/icons/*`, favicons) sont servis tels quels. `/sw.js` est envoyé avec `Cache-Control: no-cache`.

## Application installable (PWA)

La console peut s’installer sur l’écran d’accueil (iPhone / Safari), Android (Chrome) et PC (Chrome / Edge), en mode `standalone`.

- Manifeste : `public/manifest.webmanifest`
- Icônes : `public/icons/`, `public/apple-touch-icon.png`
- Service worker : `public/sw.js` — cache uniquement le shell statique ; jamais l’API (`procope.grosbit.com`, `/api/*`), ni les réponses authentifiées, ni les requêtes non-GET
- Bouton « Installer l’application » : page de connexion et menu latéral, masqué en mode standalone

Domaine de production visé : `https://console.procopeafrique.org`.

## Authentification

- `POST /api/admin/auth/login` avec `{ email, password }` → `{ token, user }`
- Les appels suivants envoient `Authorization: Bearer <token>`
- `POST /api/admin/auth/logout`
- `GET /api/admin/auth/me`

L’accès à la console exige une authentification réelle contre l’API. En cas d’erreur, un message sobre s’affiche ; aucune donnée d’exemple n’est chargée.

## Contrat JSON `/api/admin/*`

Les chemins ci-dessous correspondent aux 17 contrôleurs admin PHP. Les listes paginées renvoient `{ rows, total, page, pages }`. Les actions renvoient `{ message }` (et éventuellement l’entité).

### AuthController
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/me`
- `GET /api/admin/nav-counts` → `{ newMessages, pendingTestimonials }`

### DashboardController
- `GET /api/admin/dashboard`

### FormationsController
- `GET /api/admin/formations`
- `GET /api/admin/formations/options`
- `GET /api/admin/formations/{id}`
- `POST /api/admin/formations` (multipart : champs + `affiche`)
- `POST /api/admin/formations/{id}`
- `POST /api/admin/formations/{id}/toggle`
- `POST /api/admin/formations/{id}/archive`
- `POST /api/admin/formations/{id}/delete`
- `POST /api/admin/formations/{id}/announce`

### InscriptionsController
- `GET /api/admin/inscriptions` (filtres `formation_id`, `statut`, `q`, `from`, `to`, `page`)
- `GET /api/admin/inscriptions/export` (binaire XLSX/CSV)
- `GET /api/admin/inscriptions/{id}`
- `GET /api/admin/inscriptions/{id}/proof` (binaire image/PDF)
- `POST /api/admin/inscriptions/{id}/status` `{ statut }`
- `POST /api/admin/inscriptions/{id}/validate-payment` `{ amount_received }`
- `POST /api/admin/inscriptions/{id}/send-mail` `{ type }`

### GalleriesController
- `GET /api/admin/galeries`
- `GET /api/admin/galeries/{id}`
- `POST /api/admin/galeries` (multipart)
- `POST /api/admin/galeries/{id}`
- `POST /api/admin/galeries/{id}/publish`
- `POST /api/admin/galeries/{id}/delete`
- `POST /api/admin/galeries/{id}/images`
- `POST /api/admin/galeries/{id}/images/{img}/delete|up|down`

### JobOffersController
- `GET /api/admin/emplois`
- `GET /api/admin/emplois/{id}`
- `POST /api/admin/emplois` (multipart)
- `POST /api/admin/emplois/{id}`
- `POST /api/admin/emplois/{id}/publish|archive|delete|announce`
- `POST /api/admin/emplois/{id}/images`
- `POST /api/admin/emplois/{id}/images/{img}/main|delete`
- `POST /api/admin/emplois/reminders/run`

### JobApplicationsController
- `GET /api/admin/emplois/candidatures`
- `GET /api/admin/emplois/candidatures/export|pdf`
- `GET /api/admin/emplois/{id}/candidatures`
- `GET /api/admin/emplois/{id}/candidatures/export|pdf`
- `GET /api/admin/emplois/candidatures/{id}`
- `POST /api/admin/emplois/candidatures/{id}/status`
- `GET /api/admin/emplois/candidatures/{id}/cv`
- `GET /api/admin/emplois/candidatures/{id}/cv/fichier` (PDF)

### IncubationCallsController
- `GET /api/admin/appels`
- `GET /api/admin/appels/{id}`
- `POST /api/admin/appels`
- `POST /api/admin/appels/{id}`
- `POST /api/admin/appels/{id}/publish|archive|delete`

### ProjectsController
- `GET /api/admin/projets`
- `GET /api/admin/projets/{id}`
- `POST /api/admin/projets` (multipart)
- `POST /api/admin/projets/{id}`
- `POST /api/admin/projets/{id}/publish|archive|delete|announce`
- `POST /api/admin/projets/{id}/images`
- `POST /api/admin/projets/{id}/images/{img}/main|delete`

### ProjectApplicationsController
- `GET /api/admin/projets/depots`
- `GET /api/admin/projets/depots/export|pdf`
- `GET /api/admin/projets/depots/{id}`
- `POST /api/admin/projets/depots/{id}/status|prepare|delete`
- `GET /api/admin/projets/depots/{id}/fichier`
- `GET /api/admin/projets/depots/{id}/fichier/fichier` (PDF)

### TestimonialsController
- `GET /api/admin/temoignages`
- `GET /api/admin/temoignages/{id}`
- `POST /api/admin/temoignages` (multipart)
- `POST /api/admin/temoignages/{id}`
- `POST /api/admin/temoignages/{id}/publish|refuse|delete`

### MessagesController
- `GET /api/admin/messages`
- `GET /api/admin/messages/{id}`
- `POST /api/admin/messages/{id}/status|reply|delete`
- `POST /api/admin/messages/{id}/preview-reply`
- `POST /api/admin/messages/delete-batch` `{ ids: [] }`

### ArchivesController
- `GET /api/admin/archives`
- `GET /api/admin/archives/{id}`
- `POST /api/admin/archives/{id}/restore`
- `GET /api/admin/archives/emplois/{id}`
- `GET /api/admin/archives/emplois/{id}/export|pdf`
- `POST /api/admin/archives/emplois/{id}/restore`
- `GET /api/admin/archives/projets/{id}`
- `GET /api/admin/archives/projets/{id}/export|pdf`
- `POST /api/admin/archives/projets/{id}/restore`
- `POST /api/admin/archives/appels/{id}/restore`

### AutomationsController
- `GET /api/admin/automations`
- `POST /api/admin/automations` `{ key, value }`
- `POST /api/admin/automations/test-mail` `{ test_email }`
- `POST /api/admin/automations/logs/purge-failed`
- `GET /api/admin/automations/preview/{template}` (HTML)
- `GET /api/admin/automations/templates/{name}`
- `POST /api/admin/automations/templates/{name}` `{ subject, body }`
- `POST /api/admin/automations/templates/{name}/reset`

### UsersController
- `GET /api/admin/users`
- `GET /api/admin/users/{id}`
- `POST /api/admin/users`
- `POST /api/admin/users/{id}`
- `POST /api/admin/users/{id}/delete`

### SettingsController
- `GET /api/admin/settings`
- `POST /api/admin/settings`

### SurveillanceController
- `GET /api/admin/surveillance`

## Déploiement Vercel

1. Créer un projet Vercel pointant vers ce dépôt, **Root Directory** = `procope-admin`.
2. Framework : Vite. Build : `npm run build`. Output : `dist`.
3. Domaine souhaité : `console-procope.vercel.app`.
4. Ajouter l’origine de la console dans `CORS_ORIGINS` de l’API, et autoriser l’en-tête `Authorization`.

## Rôles

| Rôle | Accès |
|------|--------|
| `operator` | Tableau de bord, formations (lecture), galeries (lecture), archives, inscriptions, messages, témoignages |
| `admin` | + emplois, appels, projets, automatisations, réglages, exports |
| `super_admin` | + utilisateurs, surveillance |
