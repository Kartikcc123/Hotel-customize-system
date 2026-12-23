# AtithiOS — Hotel Customize System

A full-stack hospitality platform for building, customizing, and operating hotel properties without a separate frontend or backend setup.

**Live demo:** https://hotel-customize-system.onrender.com/

AtithiOS combines a no-code visual website builder, a 36-state Indian regional theme engine, direct reservations, guest management, property operations, and optional Gemini AI tools in one React and Express application.

## Overview

AtithiOS gives hotel teams a private Admin Studio and a responsive public storefront from the same application. Administrators can configure branding, pages, themes, rooms, inventory, bookings, guests, offers, and staff roles; guests can browse properties, check availability, make reservations, and use AI-assisted experiences.

## Highlights

- **No-code visual builder** — edit 20 hospitality pages and modular sections with live desktop, tablet, and mobile previews.
- **36 regional themes** — switch among design presets inspired by Indian states and Union Territories with regional palettes, motifs, typography, and layout styling.
- **Global identity sync** — update a hotel name or city once and propagate it across pages, metadata, maps, invoices, and browser titles.
- **Direct booking engine** — check room availability atomically, calculate seasonal and weekend pricing, apply coupons, accept multiple payment options, and generate GST tax invoices.
- **Hospitality operations** — manage rooms, reservations, the front desk, housekeeping, restaurant and in-room dining, leads, offers, reviews, and staff permissions.
- **Multi-property support** — onboard and switch between multiple hotels from a single Admin Studio.
- **Revenue intelligence** — track ADR, RevPAR, occupancy, guest segments, and export operational data.
- **Interactive experiences** — explore Three.js hotel architecture scenes and Google Maps-based property and attraction views.
- **Optional Gemini AI** — use an AI suite matcher, concierge, copywriter, media tools, revenue advisor, and grounded research features.
- **Draft-to-publish workflow** — preview changes before publishing, retain version history, and roll back from the Admin Studio.

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Tailwind CSS 4, Framer Motion, Lucide React, Recharts |
| 3D and maps | Three.js, `@vis.gl/react-google-maps` |
| Backend | Node.js, Express 4, Zod |
| Data | MongoDB 8 or the built-in persistent local document store |
| Authentication | Signed JWT sessions with `jose`, salted `scrypt` passwords, and optional Google OAuth |
| AI | Google Gen AI SDK |
| Tooling | Vite 8, `tsx`, TypeScript 7 |

## Application Structure

```text
.
├── server.ts                 # Express API, authentication, booking, AI routes, and SPA serving
├── server/
│   ├── ai.ts                 # Gemini AI integrations
│   ├── auth.ts               # Session and password authentication
│   └── db.ts                 # MongoDB and local document-store adapter
├── src/
│   ├── App.tsx               # Storefront and Admin Studio routing
│   ├── components/
│   │   ├── storefront/       # Public website and guest flows
│   │   └── admin/            # Admin modules and customization studio
│   ├── data/                 # Regional themes, seed data, and translations
│   ├── lib/                  # API client and hotel identity synchronization
│   └── types/                # Shared TypeScript platform types
├── vite.config.ts
├── package.json
└── .env.example
```

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Public hotel storefront |
| `/admin` | Private Admin Studio |

The Admin Studio is not linked from the public navigation. Open `/admin` directly, then initialize Super Admin credentials on the first launch or configure `ADMIN_PASSCODE` for server-side passcode access.

## Prerequisites

- Node.js 22 or newer
- npm
- MongoDB is optional; the application includes a persistent local document-store fallback
- Google and Gemini credentials are optional unless you enable their integrations

## Run Locally

```bash
# Clone and enter the project
git clone https://github.com/Kartikcc123/Hotel-customize-system.git
cd Hotel-customize-system

# Install dependencies
npm install

# Create local environment configuration
cp .env.example .env

# Start Express and Vite development services
npm run dev
```

Open:

- Storefront: http://localhost:3000
- Admin Studio: http://localhost:3000/admin

The server uses `PORT` when set and otherwise listens on port `3000`.

## Environment Variables

Copy `.env.example` to `.env`. External services are optional unless their corresponding feature is needed.

| Variable | Required | Purpose |
| --- | :---: | --- |
| `PORT` | No | HTTP port; defaults to `3000` |
| `NODE_ENV` | No | Set to `production` when serving the built application |
| `APP_URL` | No | Public deployment URL; also used for secure auth cookie behavior |
| `AUTH_SECRET` | Recommended | High-entropy secret used to sign 7-day admin sessions |
| `ADMIN_PASSCODE` | No | Server-side passcode for quick admin unlock |
| `MONGODB_URI` | No | MongoDB Atlas or self-hosted MongoDB connection string |
| `MONGODB_DB_NAME` | No | Database name; defaults to `atithios_hospitality` |
| `AUTH_GOOGLE_ID` | No | Google OAuth client ID |
| `AUTH_GOOGLE_SECRET` | No | Google OAuth client secret |
| `GEMINI_API_KEY` | No | Google Gemini API key for AI features |
| `VITE_GOOGLE_MAPS_API_KEY` | No | Browser Google Maps Platform API key |
| `RAZORPAY_WEBHOOK_SECRET` | No | HMAC secret for Razorpay webhook verification |

> Keep secrets server-side. Only variables prefixed with `VITE_` are intended for browser bundles.

## Available Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the full-stack Express and Vite development server |
| `npm run build` | Build the optimized frontend into `dist/` |
| `npm start` | Start the production Express server |
| `npm run lint` | Run the TypeScript compiler without emitting files |
| `npm run clean` | Remove generated `dist` and `server.js` files |

## Data Storage

AtithiOS initializes seeded demo hotel data on startup. When `MONGODB_URI` is configured, the application uses MongoDB. Otherwise, it uses a MongoDB-compatible local persistent document store so development and self-hosting remain usable without an external database.

Set a stable `AUTH_SECRET` in production. Without one, the server generates an ephemeral secret at startup, which invalidates existing sessions after restart.

## Deploy on Render

1. Create a **Web Service** and connect this GitHub repository.
2. Use `npm install && npm run build` as the build command.
3. Use `npm start` as the start command.
4. Set `NODE_ENV=production` and a strong `AUTH_SECRET`.
5. Add optional variables such as `MONGODB_URI`, `GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, and `APP_URL`.
6. Deploy and open the assigned Render URL.

For production, configure MongoDB and provider secrets before enabling account or AI workflows. Ensure `APP_URL` matches the externally reachable HTTPS origin.

## Live Demo

https://hotel-customize-system.onrender.com/

## Contributing

Bug reports and pull requests are welcome. For substantial feature proposals, open an issue with the problem, intended behavior, affected modules, and suggested implementation approach.
