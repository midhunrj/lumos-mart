# LumosMart — Role-Based E-Commerce Platform

A full-stack, role-based e-commerce web application built for the **Lumos Logic Full Stack Developer Internship** technical assessment. It enforces strict backend role-based access control (RBAC) across **Admin**, **Sales Person**, and **User** roles, integrates **Cloudinary** for direct image uploads and **Razorpay (Test Mode)** for payment verification, and is configured for deployment on **Render** (Backend + PostgreSQL) and **Vercel** (Frontend).

---

## Live Deployment & Repository Links

- **Live Frontend (Vercel):** `<ADD_YOUR_VERCEL_URL>`
- **Live Backend API (Render):** `<ADD_YOUR_RENDER_URL>`
- **Health Check Endpoint:** `<ADD_YOUR_RENDER_URL>/api/health`

> Replace the placeholders above with your deployed Render and Vercel URLs after deployment.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, React Router v7, Lucide React |
| **Backend** | Node.js (v22), Express 4, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, Helmet, Morgan |
| **Database** | PostgreSQL (`pg` in production; embedded `@electric-sql/pglite` fallback for zero-setup local dev) |
| **Image Storage** | Cloudinary (`cloudinary` SDK v2 via memory buffer stream) |
| **Payments** | Razorpay Checkout & Orders API (`razorpay` SDK, Test Mode + HMAC-SHA256 verification) |
| **Deployment** | Render (Backend API + Managed PostgreSQL) & Vercel (Frontend SPA) |

---

## Test Login Credentials

All demo accounts are automatically seeded on first backend startup (`backend/src/config/seed.js`):

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Admin** | `admin@example.com` | `Password123!` | Full control: all products, user roles, all orders & status updates, sales stats |
| **Sales Person** | `sales@example.com` | `Password123!` | Add, edit, delete **only their own** products; view orders containing their products |
| **Sales Person 2** | `sales2@example.com` | `Password123!` | Second seller account for testing ownership isolation (`403` on other seller's items) |
| **User (Customer)** | `user@example.com` | `Password123!` | Browse, search, filter, manage wishlist & cart, Razorpay checkout, view own orders |

---

## Project Structure

```text
lumos-ecommerce/
├── .env.example
├── .gitignore
├── render.yaml                  # Render Blueprint (Web Service + PostgreSQL)
├── README.md
├── IMPLEMENTATION_REPORT.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js               # Express app, CORS, Helmet, routes
│   │   ├── server.js            # DB init, seed, HTTP server startup
│   │   ├── config/              # env, db (pg + pglite), initDb, seed, cloudinary
│   │   ├── middleware/          # authenticate, authorize(...roles), uploadImage, errorHandler
│   │   ├── controllers/         # auth, product, cart, wishlist, order, admin
│   │   └── routes/              # REST API routes
│   └── tests/
│       └── api.test.js          # Node built-in integration & RBAC test suite
└── frontend/
    ├── .env.example
    ├── vercel.json              # SPA route rewrite rules for Vercel
    ├── index.html               # Includes Razorpay Checkout script
    └── src/
        ├── api/client.js        # API fetch wrapper + INR formatter
        ├── context/             # AuthContext, StoreContext (cart/wishlist/toasts)
        ├── components/          # Navbar, ProductCard, ProductModal, ProductFormModal, ProtectedRoute
        └── pages/               # Home, Login, Register, Wishlist, Cart, Orders, SellerDashboard, AdminDashboard
```

---

## Environment Variables

Copy `.env.example` into `backend/.env` and `frontend/.env` (never commit real `.env` files).

### Backend (`backend/.env`)

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Express server port | `5000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `CLIENT_URL` | Allowed frontend origin(s) for CORS | `http://localhost:5173` |
| `DATABASE_URL` | PostgreSQL connection URL (omit locally to use embedded PGlite) | `postgresql://user:pass@host:5432/db` |
| `JWT_SECRET` | Secret key for signing JWT tokens | `your_strong_secret_min_32_chars` |
| `JWT_EXPIRES_IN` | JWT lifetime | `7d` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | `your_cloud_name` |
| `CLOUDINARY_API_KEY` | Cloudinary API key | `123456789012345` |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | `your_cloudinary_secret` |
| `RAZORPAY_KEY_ID` | Razorpay **Test Mode** Key ID | `rzp_test_xxxxxxxxxxxx` |
| `RAZORPAY_KEY_SECRET` | Razorpay **Test Mode** Key Secret | `your_razorpay_secret` |

### Frontend (`frontend/.env`)

| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Base URL of backend `/api` | `http://localhost:5000/api` |
| `VITE_RAZORPAY_KEY_ID` | Razorpay **Test Mode** Key ID | `rzp_test_xxxxxxxxxxxx` |

---

## Local Setup & Installation

### 1. Clone the repository
```bash
git clone <YOUR_GITHUB_REPO_URL>
cd lumos-ecommerce
```

### 2. Start the Backend
```bash
cd backend
npm install
cp .env.example .env   # Add your Cloudinary & Razorpay Test keys (DATABASE_URL optional locally)
npm run dev
```
The API starts at `http://localhost:5000`, creates all PostgreSQL tables automatically, and seeds the demo accounts + 8 sample products.

### 3. Start the Frontend
```bash
cd ../frontend
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173`.

### 4. Run Backend Integration & RBAC Tests
```bash
cd backend
npm test
```

---

## Feature Completion Summary

| Feature | Implementation Summary | How It Works | Assumptions / Notes |
| --- | --- | --- | --- |
| **Authentication** | JWT-based auth with `bcryptjs` password hashing | Passwords hashed with 10 salt rounds; login issues a signed JWT verified on protected routes via `authenticate`. Public signup only permits `user` or `sales` (never `admin`). | Token stored in `localStorage`. |
| **Role-Based Access Control** | Backend `authorize(...roles)` middleware + ownership checks | Every protected API route checks the user's fresh DB role and returns `401`/`403` on unauthorized calls. Sales Persons editing/deleting another seller's product receive `403 Forbidden`. | UI navigation also adapts dynamically by role. |
| **Product CRUD & Search** | Full CRUD + search, category, price range, and sorting | Public `GET /api/products` runs parameterized SQL filters (`ILIKE`, category, `minPrice`/`maxPrice`, sort). Create/Update/Delete restricted to `admin` and `sales`. | Seeded with 8 sample products on initial boot. |
| **Cloudinary Image Upload** | Direct memory-stream upload via Multer + Cloudinary SDK | `multer.memoryStorage()` holds the uploaded image buffer in RAM (max 5 MB) and streams it to Cloudinary; only `secure_url` and `public_id` are stored in PostgreSQL. | Requires valid Cloudinary env vars for new uploads. |
| **Wishlist & Cart** | Persistent database-backed wishlist and cart | `wishlist_items` and `cart_items` tables persist items across sessions, validate quantities against product stock, and update navbar badge counts live. | Cart requires authenticated session. |
| **Razorpay Checkout** | Test Mode order creation + HMAC-SHA256 verification | Backend computes cart total server-side, creates a Razorpay order, and verifies `razorpay_order_id + "\|" + razorpay_payment_id` with `crypto.timingSafeEqual` inside a DB transaction before creating orders, decrementing stock, and clearing the cart. | Uses Razorpay official Test Mode credentials. |
| **Order History & Dashboards** | Dedicated views for User, Sales Person, and Admin | Users see their past orders; Sales Persons see seller revenue, units sold, and orders filtered to their items; Admins view platform stats, manage all products, update order statuses, and change user roles. | Admin cannot demote their own account. |
| **Deployment Config** | Render Blueprint + Vercel SPA rewrites | `render.yaml` configures the Node web service + PostgreSQL; `frontend/vercel.json` rewrites SPA routes to `/index.html`. | Live URLs added once deployed. |

---

## Screenshots

> Add 2–3 screenshots of the live deployed application under `docs/screenshots/` and link them below before final submission:
> - `docs/screenshots/storefront.png` — Storefront, Search & Category Filters
> - `docs/screenshots/cart-checkout.png` — Cart & Razorpay Checkout Flow
> - `docs/screenshots/admin-dashboard.png` — Admin Control Center & Sales Stats
