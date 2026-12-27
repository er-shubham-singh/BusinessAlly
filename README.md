# BusinessAlly — Full-Stack Business, Capital, Consultancy & Growth Platform

Production-grade, mobile-first full-stack web platform built with **Next.js (App Router, React 19, Tailwind CSS v4)** and **Node.js + Express 5 + MongoDB (Mongoose) + Socket.IO**.

- Written wordmark: **BusinessAlly** (no logo images inside UI chrome; only `icon.svg` and OG metadata)
- Currency: **₹ INR** throughout (`en-IN` formatting)
- Live domain placeholder: `https://www.businessally.in`

## Project Structure

- `backend/` — Express 5 + Mongoose + Socket.IO + node-cron + pdfkit + nodemailer API server (`/api/v1/*`)
- `frontend/` — Next.js App Router + React 19 + Tailwind CSS v4 + Recharts + Lucide React

## Quick Start

### 1. Start MongoDB
Ensure local MongoDB (`mongod`) is running on `mongodb://127.0.0.1:27017/businessally` (or update `backend/.env` with your MongoDB Atlas URI).

### 2. Seed the Database (Always dry-run first!)
```powershell
npm.cmd run seed:dry --prefix backend
npm.cmd run seed --prefix backend
```

### 3. Run Backend & Frontend
```powershell
# Terminal 1 (API + Socket.IO + Cron Schedulers)
npm.cmd run dev --prefix backend

# Terminal 2 (Next.js App Router)
npm.cmd run dev --prefix frontend
```

Open `http://localhost:3000` (API health check at `http://localhost:5000/api/v1/health`).

## Seeded Demo Accounts

Password for all demo accounts: `Demo@2026!`

| Role | Email | Panel Path |
| --- | --- | --- |
| **Admin** | `admin@businessally.in` | `/admin` |
| **Business / Startup** | `founder@kavyafin.in` | `/business-panel` |
| **Investor** | `rohan@vertexangel.in` | `/investor-panel` |
| **Consultant** | `meera@iyeradvisory.in` | `/consultancy-panel` |
| **User / Client** | `siddharth@example.com` | `/client-panel` |

Demo Coupons: `ALLY100` (100% Free Unlock), `LAUNCH20` (20% Off).

## Key Architectural Guarantees

- **Strict Role Isolation:** `PanelAccessGate` blocks cross-role access inside the same session.
- **Work-Email Enforcement:** `validateCompanyEmail` enforces official company domains ONLY for new Business registrations and `POST /api/v1/projects`.
- **Universal Filter Drawer:** Single reusable `FilterDrawer` component (mobile bottom sheet / desktop right drawer) across all 8 directories.
- **Strict Directory Deduplication:** `/founders` hosts 5 mutually exclusive cohort tabs (`All` default); `/co-founders` excludes `YC Alumni` and `/founder/i` roles.
- **Consultant Privacy & Slot Guard:** Contact fields stay server-masked until payment; unscheduled consultants return `400 NO_TIME_SLOTS`.
- **Strict Contact Visibility:** Mail shown when any email exists; Chat shown ONLY when linked to a verified User (`403 CHAT_UNAVAILABLE` otherwise).
- **Tiered Credit Outreach:** Top Tier (`10 cr`), Mid Tier (`5 cr`), Entry Tier (`2 cr`), one-time per contact & channel, sender confirmation copy, auto-refund on failure/unsubscribe.
- **Background Schedulers:** Meeting auto-link + 5m/1m Socket.IO reminders (every 30s) & scheduled blog publisher (every 60s).
