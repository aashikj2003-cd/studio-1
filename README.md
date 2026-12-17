# KIRUBAI STUDIO — Updated v2 (Render-Ready)

## What Was Fixed
- **Crash Prevention on Render:** Previously `server.js` threw a fatal error and crashed immediately if `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` were missing or malformed during initial Render deploy. It now starts cleanly in **Preview Mode** until you add your Supabase keys in Render Environment Variables.
- **Node Engine Flexibility:** Updated `package.json` `engines.node` from strict `22.x` to `>=18.0.0` so Render builds cleanly on any Node LTS version.
- **New Conversion Features & Switches Added in `index.html`:**
  - **Light / Dark Theme Switch** in the top navigation bar.
  - **Service Category Filter Chips** (All, Weddings, Films & Drone, Portraits & Events).
  - **Interactive Add-On Toggle Switches** with live ₹ estimate calculator (4K Drone, Candid Upgrade, Luxury Album, Express 48-Hr Highlights, Pre-Wedding Shoot).
  - **Instant WhatsApp Confirmation Button** that bundles the customer's details, selected switches, and estimated add-on total into a pre-filled WhatsApp message.
  - **Live Booking Status Badge** (`Accepting 2026–2027 Bookings`).

## How to Deploy on Render
1. Upload these files (including `render.yaml`, `package.json`, `server.js`, `index.html`) to a GitHub repository.
2. In Render, click **New → Blueprint** (or **New → Web Service**) and connect your repository.
3. Build command: `npm install` | Start command: `npm start` | Health check: `/health`.
4. (Optional for live DB) Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Render Environment Variables and run `schema.sql` in your Supabase SQL Editor.
