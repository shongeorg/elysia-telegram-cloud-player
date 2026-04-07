# player

Vite + Vue music player UI.

## Features

- Track list on `/` (tap to play)
- Favorites (heart) saved in `localStorage`
- Separate `/favorites` page
- Favorites playlist mode (Next/Prev/ended loops inside favorites)
- Responsive layout (mobile/tablet fixed bottom player, desktop sticky side player)
- PWA (service worker + manifest)

## Routes

- `/` - all tracks
- `/favorites` - favorites only

## Backend / API

The app expects:

- `GET {VITE_MUSIC_API_URL}/api/music` -> array of files:
  - `id` (string/number)
  - `file_name` (string)
  - `download_url` (string | null) - direct audio URL

## Environment

- `VITE_MUSIC_API_URL` - backend base URL (default: `https://elysia-telegram-cloude-storage.vercel.app`)

## Scripts (bun)

```sh
bun install
bun dev
bun run build
bun run deploy
```

`deploy` runs `vc deploy --prod` (Vercel CLI must be installed + logged in).

## PWA notes (cache)

After deploying updates, icons can be cached by the browser + service worker. If the favicon/app icon does not update:

- Hard reload: `Ctrl+Shift+R`
- Chrome DevTools -> Application -> Service Workers -> Unregister (or "Update on reload")
- Chrome DevTools -> Application -> Clear Storage -> Clear site data
