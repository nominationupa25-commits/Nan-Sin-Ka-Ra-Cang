# Coming To You

Live Pickup & Delivery Tracking.

## Free-first architecture

- React + Vite
- Supabase Free
- GitHub Pages
- Supabase Authentication for the two drivers
- Supabase Realtime for public customer updates
- Leaflet + OpenStreetMap for the map
- No customer login
- No private viewer-link table

## Customer experience

Each house has a public page:

`/public/<HOUSE_UUID>`

The customer does not search for or select a house. They open their public page directly and see the live state for that house.

## 1. Create Supabase project

Create a free Supabase project.

Open SQL Editor and run:

`supabase/schema.sql`

Then create exactly two driver users under Authentication > Users.

## 2. Configure local environment

Copy `.env.example` to `.env.local` and fill in:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_PUBLIC_APP_URL`

Never put a Supabase service-role key into this frontend.

## 3. Run

```bash
npm install
npm run dev
```

Open the Vite local address shown in the terminal.

## 4. Add houses

Login as a driver, open Houses, and add:

- House / Owner Name
- Address
- Latitude
- Longitude

Coordinates are optional for saving a house but needed for accurate map/distance calculations.

## 5. Customer public page

After adding a house, use the public button in the driver dashboard to copy:

`https://YOUR-GITHUB-PAGES-SITE/public/HOUSE_UUID`

The customer does not log in and does not search for the house.

## 6. GitHub Pages

Push the project to a GitHub repository.

Build with:

```bash
npm run build
```

Deploy the `dist` folder with GitHub Pages.

Because this is a single-page React app, GitHub Pages needs SPA fallback handling for direct routes such as `/public/<HOUSE_UUID>`. The simplest production setup is to publish a `404.html` copy of `index.html` and use the same Vite base path as your repository. For a project repository named `coming-to-you`, set `base: "/coming-to-you/"` in `vite.config.js`.

## Important free-plan note

The public viewer is deliberately lightweight. Each viewer subscribes only to the public projection for its house rather than the full driver database.

## Next production improvements

1. Add a real route/ETA provider instead of the simple straight-line ETA.
2. Add a driver-only `drivers` table to enforce exactly two authorized drivers at the database level.
3. Add trip creation/reordering UI.
4. Add automatic notification creation when status changes.
5. Add offline/poor-network handling.
6. Add GitHub Pages SPA routing configuration.
