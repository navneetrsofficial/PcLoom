# PcLoom Frontend

React 19 + Vite single-page application for **PcLoom** (deployed on Vercel at [pc-loom.vercel.app](https://pc-loom.vercel.app/)).

## Scripts

- `npm run dev` — Start local Vite dev server (`http://localhost:5173`, proxies `/api` to `http://127.0.0.1:8000`)
- `npm run build` — Build production bundle into `dist/`
- `npm run lint` — Run Oxlint checks
- `npm run preview` — Preview the production build locally

## Environment

See [`.env.example`](./.env.example). Set `VITE_API_BASE_URL` to your deployed backend `/api` URL in production, or leave unset / `/api` for local development with Vite's proxy.
