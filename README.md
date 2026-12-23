# Hotel Customize System (AtithiOS)

A full-stack, no-code **Hotel Website Customization & Hospitality Management System** that lets you build, style, and redesign any hotel website independently — **without changing a single line of code**.

Switch across authentic design themes inspired by **all 36 Indian States & Union Territories** (Rajasthan, Gujarat, Kerala, Goa, Himachal Pradesh, Punjab, Tamil Nadu, Maharashtra, West Bengal, Jammu & Kashmir, and more), customize page layouts, sections, text, images, colors, and typography, and manage reservations, rooms, dining, and guest CRM from a private Admin Studio.

**Live Demo:** https://hotel-customize-system.onrender.com/

---

## Key Features

### 1. All-India 36-State Cultural Design Engine
- Choose from **36 regional theme presets** covering every Indian State & Union Territory — each bringing authentic regional color palettes, architectural motifs (Jharokha, Bandhani, Nalukettu, Azulejo, Phulkari, Kath-Kuni, Kolam, Warli, Terracotta, Kalamkari, and more), typography, and cultural storytelling.
- Customize colors, display/body fonts, border radius, button/card styles, and per-page theme overrides with **live Desktop, Tablet, Mobile, and 3D previews**.
- Save custom theme presets, duplicate themes, or reset to regional defaults anytime.

### 2. No-Code Drag-and-Drop Visual Website Builder
- Manage **20 built-in hospitality pages** (Home, About, Rooms & Suites, Room Details, Booking, Dining, Facilities, Cultural Experiences, Nearby Attractions, Gallery, Offers, Weddings, Conferences, Travel Journal, Contact, FAQs, Booking Confirmation, and Policy pages) plus create unlimited **custom landing pages**.
- Add, reorder (drag & drop), duplicate, hide, or delete **24 modular section types** (Hero Banner, Quick Booking Bar, Image Slider, Video Feature, Welcome Editorial, Rooms Grid, 3D Architecture Tour, Dining, Pool & Spa, Cultural Experiences, Packages, Testimonials, Awards, Gallery, Google Map, Newsletter, and more).
- Edit every headline, subtitle, paragraph, button label, and display image directly from the studio.
- Full **Draft → Publish Live** workflow with **Version History & 1-Click Rollback**.

### 3. Instant Global Hotel Name & City Sync
- Change your **Hotel Name** or **City** from the Dashboard, Settings, or Regional Design Studio, and the system automatically replaces the old name/city across the **entire website**: header wordmark, footer & copyright, homepage hero, address & tagline, all 20 pages, map titles, invoices, browser tab title, and SEO metadata.

### 4. Responsive Performance-First Storefront
- Designed for fast load times with Vite production bundling and responsive layouts across **mobile, tablet, and desktop**.
- Clean mobile header with a dedicated slide-down navigation drawer housing links, language selector, property switcher, and AI Concierge.
- Responsive slide-over sidebar in Admin Studio for managing properties on phones and tablets.

### 5. Interactive 3D Architecture & Maps
- **3D Architectural Viewer (Three.js):** Guests can orbit regional hotel pavilions (Rajputana Palace, Kerala Nalukettu, Goan Coastal Villa, Himalayan Chalet, Heritage Courtyard), toggle Golden/Morning/Twilight lighting, and slide a roof cutaway to inspect interiors.
- **Google Maps Platform Integration:** Interactive property map, nearby places search, and AI-grounded local attraction guide.

### 6. End-to-End Hotel Operations, Booking Engine & CRM
- **Direct Booking Engine:** Live atomic room-inventory check, seasonal/weekend dynamic pricing, coupon codes, multiple payment options (Razorpay, UPI, Card, Net Banking, Pay at Hotel), and printable GST tax invoices.
- **Operations Modules:** Room Management, Booking Management, Reservations Calendar, Front Desk, Housekeeping Board, Restaurant & In-Room Dining Desk.
- **CRM & Growth:** Multi-segment Guest CRM, Event/Wedding/Corporate Lead Pipeline, Offers & Coupons, Marketing Automations, Guest Reviews Moderation, Revenue Analytics (ADR, RevPAR, Occupancy) with CSV export, and Role-Based Staff Permissions.
- **Multi-Property SaaS Support:** Launch and manage multiple hotels from one Admin Studio via the New Property Onboarding Wizard.

### 7. Integrated Gemini AI Studio (Optional)
- Guest-facing **AI Suite Matcher** & **AI Concierge** (with optional live web search grounding).
- Admin **AI Copywriter**, **Media Studio** (image/video generation & photo analysis), **Revenue Strategy Advisor**, and **Autonomous Market Deep Research**.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons, Recharts |
| **3D & Maps** | Three.js (`three`), `@vis.gl/react-google-maps` |
| **Backend** | Node.js, Express 4, Zod, `tsx` |
| **Database** | MongoDB (`mongodb`) with automatic local persistent document-store fallback when `MONGODB_URI` is not set |
| **Auth** | Signed JWT sessions (`jose`), salted password hashing, optional Google OAuth |
| **AI** | Google GenAI SDK (`@google/genai`) |
| **Build & Hosting** | Vite 8, hosted on [Render](https://render.com) |

---

## Project Structure

```text
Hotel-customize-system/
├── server.ts                         # Express API, auth routes, booking engine, AI routes & SPA server
├── server/
│   ├── ai.ts                         # Gemini AI integrations
│   ├── auth.ts                       # JWT session & password/OAuth helpers
│   └── db.ts                         # MongoDB + local JSON document-store abstraction
├── src/
│   ├── App.tsx                       # Storefront (/) and private Admin Studio (/admin) router
│   ├── components/
│   │   ├── storefront/               # Public hotel website, booking flow & guest AI drawers
│   │   ├── admin/                    # 22-module Admin Studio, Regional Design Studio & Visual Builder
│   │   ├── ThreeArchitectureViewer.tsx
│   │   ├── HotelMapSection.tsx
│   │   └── CulturalMotif.tsx
│   ├── data/
│   │   ├── regionalThemes.ts         # 36 Indian States & UTs design presets
│   │   ├── seedData.ts               # Default 20-page hotel templates & demo properties
│   │   └── i18n.ts                   # 9 Indian language UI labels
│   ├── lib/
│   │   ├── api.ts                    # Typed API client
│   │   └── hotelNameSync.ts          # Global hotel name & city replacement engine
│   └── types/platform.ts             # Shared TypeScript interfaces
├── index.html
├── vite.config.ts
└── package.json
```

---

## Private Admin Panel Access

The Admin Panel is **hidden from the public website** (no admin links or buttons appear in the public header or footer) and is accessible only via its direct URL:

- **Public Website:** `/` (Live: https://hotel-customize-system.onrender.com/)
- **Admin Studio:** `/admin` (Live: https://hotel-customize-system.onrender.com/admin)

On first launch, visiting `/admin` prompts you to initialize your Super Admin credentials.

---

## Local Development

### Prerequisites
- Node.js `>= 22.14`
- npm

### Installation & Run

```bash
# 1. Clone the repository
git clone https://github.com/Kartikcc123/Hotel-customize-system.git
cd Hotel-customize-system

# 2. Install dependencies
npm install

# 3. Configure environment variables (optional — works out of the box with local storage)
cp .env.example .env

# 4. Start the full-stack dev server (Express + Vite HMR)
npm run dev
```

Open `http://localhost:3000` for the public storefront and `http://localhost:3000/admin` for the Admin Studio.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run full-stack server with Vite HMR in development mode |
| `npm run build` | Build optimized production client bundle into `dist/` |
| `npm start` | Start production server (`NODE_ENV=production` serves `dist/`) |
| `npm run lint` | Type-check the entire project with `tsc --noEmit` |
| `npm run clean` | Remove build artifacts |

---

## Environment Variables

Copy `.env.example` to `.env` (or configure in Render's Environment tab). All external keys are optional — without `MONGODB_URI`, the app runs on a built-in persistent local document store.

| Variable | Description |
| --- | --- |
| `NODE_ENV` | Set to `production` in production deployments |
| `MONGODB_URI` | MongoDB Atlas / self-hosted URI (falls back to local store if unset) |
| `MONGODB_DB_NAME` | MongoDB database name (default: `atithios_hospitality`) |
| `AUTH_SECRET` | High-entropy secret for signing admin JWT sessions |
| `ADMIN_PASSCODE` | Optional server-side passcode for quick admin unlock |
| `GEMINI_API_KEY` | Google Gemini API key for AI Concierge, Copywriter & Strategy features |
| `VITE_GOOGLE_MAPS_API_KEY` | Browser API key for Google Maps Platform |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional Google OAuth credentials |
| `RAZORPAY_WEBHOOK_SECRET` | Optional Razorpay webhook HMAC verification secret |
| `APP_URL` | Public deployment URL (e.g. `https://hotel-customize-system.onrender.com`) |

---

## Deploying on Render

1. Connect this GitHub repository to a **Web Service** on [Render](https://render.com).
2. Configure the service commands:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
3. Add Environment Variables:
   - `NODE_ENV=production`
   - `AUTH_SECRET=<your-random-secret>`
   - *(Optional)* `MONGODB_URI`, `GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `APP_URL`
4. Deploy — Render will build `dist/` and boot the full-stack server automatically.
