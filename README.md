# ORO Cafe Kitchen: Frontend (web app)

Next.js 14 web app for ORO Cafe Kitchen: staff screens (POS, payment, barista queue, inventory, menu, reports, admin) and customer screens (customer display, order board, kiosk, table QR ordering).

The backend must be running first. See `backend-oro-cafe/README.md`.

## Default admin account

| Field | Value |
|---|---|
| Email | `admin@jojocoffee.local` |
| Username | `admin` |
| Password | `Admin@12345` |

The backend's seed step creates this account. **Change the password after your first login** (user menu, bottom of the sidebar → Change password), then create accounts for your staff under **Staff**.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- The backend API running (by default at `http://localhost:4000/api`)

## Installation

```bash
cd fronted-oro-cafe
npm install
```

### Create the `.env.local` file

```bash
cp .env.example .env.local
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead.

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | The backend address including `/api`: `http://localhost:4000/api` locally, or `https://<your-backend>.onrender.com/api` in production |

`NEXT_PUBLIC_API_URL` is baked in when the app is built. After changing it, restart `npm run dev` or rebuild.

## Running

**Development:**

```bash
npm run dev
```

Open http://localhost:3000 and log in with the admin account above.

**Production:**

```bash
npm run build
npm run start      # serves on http://localhost:3000
```

## Screens

**Staff screens (login required):**

| Path | Screen |
|---|---|
| `/pos` | Order (POS) |
| `/pos/pay/:id` | Payment: discounts, cash, card, GCash, Maya, receipt |
| `/barista` | Barista queue |
| `/orders` | Order history, reprint, void |
| `/dashboard` | Today's sales and profit |
| `/inventory`, `/inventory/counts` | Stock and stock counts |
| `/menu`, `/menu/options` | Menu, recipes, options |
| `/reports` | Sales, profit, items, inventory reports |
| `/users`, `/roles/permissions`, `/settings`, `/audit-log` | Admin |

Each staff member only sees the screens their role allows. A Cashier, for example, sees Order, Barista queue and Orders.

**Customer screens (no login):**

| Path | Where to open it |
|---|---|
| `/display` | Customer-facing display. Open it in the **same browser** as the POS, on a second monitor; it mirrors the cart and payment. |
| `/board` | TV order status board (1920×1080). Use the browser's full screen mode (F11). |
| `/kiosk` | Self-order kiosk (1080×1920 portrait touchscreen). Customers pay at the counter. |
| `/order/<table>` | Table QR ordering on the guest's phone, e.g. `/order/5`. Print the QR codes from **Settings → Table QR codes**. |

Kiosk and table ordering can be switched off in **Settings**.

> For phones to open the table QR links, the app must be reachable from the phone. Use the deployed URL, or your computer's network address (e.g. `http://192.168.1.20:3000`) with `npm run dev -- -H 0.0.0.0`. The backend's `CORS_ORIGINS` must include that address.

## Project structure

```
app/                 One folder per screen (Next.js App Router)
components/
  layout/            Sidebar shell
  ui/                Modal, page header, pagination, date range…
  charts/            Bar and column charts for dashboard/reports
  menu/              Option picker shared by POS, kiosk and QR
  ordering/          Customer ordering flow (kiosk + QR)
  orders/ inventory/ Receipts, status badges, stock modals
hooks/               useRequireAuth, pagination
lib/                 API client, endpoint wrappers, formatting, navigation
store/               Login session and POS cart (Zustand)
types/               Shared TypeScript types
```

## Deploying to Vercel

1. Import the repository in Vercel and leave **Root Directory** at its default (the repository root).
2. Add the environment variable `NEXT_PUBLIC_API_URL=https://<your-backend>.onrender.com/api`.
3. Deploy, then add the Vercel URL to the backend's `CORS_ORIGINS`.

## Troubleshooting

| Problem | Fix |
|---|---|
| Login says "Network Error" | The backend isn't running, or `NEXT_PUBLIC_API_URL` points to the wrong address. Check `http://localhost:4000/api/health`. |
| CORS error in the browser console | Add this frontend's exact address to the backend's `CORS_ORIGINS` and restart the backend. |
| "Waking up the server" banner | The hosted backend (Render free tier) is starting after sleeping; wait about 30–60 seconds. |
| Customer display stays on the welcome screen | It must be open in the same browser (same profile) as the POS tab. |
| Changed `.env.local` but nothing happened | Restart `npm run dev`. |
