# Implementation Report — LumosMart Role-Based E-Commerce Platform

**Assessment:** Lumos Logic — Full Stack Developer Internship  
**Candidate:** Midhun RJ  

---

## 1. Completed Features

1. **Relational Database Schema & Auto-Seeding (`PostgreSQL`)**
   - Designed 6 normalized tables in `backend/src/config/initDb.js`: `users`, `products`, `cart_items`, `wishlist_items`, `orders`, and `order_items`.
   - Added indexes on `products(category)`, `products(seller_id)`, `orders(user_id)`, and `order_items(seller_id)`.
   - Built idempotent auto-seeding (`backend/src/config/seed.js`) with demo `admin`, `sales`, and `user` accounts plus 8 starter products.

2. **Authentication & Backend RBAC**
   - Implemented `/api/auth/register`, `/api/auth/login`, and `/api/auth/me` with `bcryptjs` (10 salt rounds) and `jsonwebtoken`.
   - Enforced role permissions on the backend using `authenticate` and `authorize(...roles)` middleware (`backend/src/middleware/auth.js`).
   - Enforced product ownership in `productController.js`: `sales` users can only edit/delete products where `product.seller_id === req.user.id`, while `admin` can manage all products.

3. **Product CRUD, Filtering & Cloudinary Image Upload**
   - Implemented `GET /api/products` supporting keyword search (`search`), `category`, `minPrice`, `maxPrice`, `sort` (`newest`, `price_asc`, `price_desc`), and pagination.
   - Configured `multer` with `memoryStorage()` (`5 MB` limit, JPEG/PNG/WebP/GIF allowlist) and `cloudinary.uploader.upload_stream` so raw image files are never saved on the backend filesystem.

4. **Wishlist & Shopping Cart**
   - Implemented `/api/wishlist` (list, add, remove) and `/api/cart` (list, add, quantity update, remove item, clear) with server-side stock validation.
   - Synced live item counts in the React `Navbar` via `StoreContext`.

5. **Razorpay Checkout (Test Mode) & Signature Verification**
   - `POST /api/orders/create-razorpay-order` reads cart items from PostgreSQL, validates stock, computes the payable total server-side, and creates an order via the `razorpay` SDK.
   - `POST /api/orders/verify-payment` verifies the Razorpay HMAC-SHA256 signature using `crypto.timingSafeEqual` before executing an atomic database transaction that records `orders` + `order_items`, decrements `products.stock`, and clears `cart_items`.

6. **Order History & Role-Specific Dashboards**
   - **User:** `/orders` (`OrdersPage.jsx`) displays personal order history, payment IDs, shipping addresses, and status badges.
   - **Sales Person:** `/seller` (`SellerDashboardPage.jsx`) displays seller revenue, units sold, CRUD controls for their own products, and customer orders filtered to their line items (`GET /api/orders/seller-orders`).
   - **Admin:** `/admin` (`AdminDashboardPage.jsx`) displays platform revenue/order/user/product stats (`GET /api/admin/stats`), all-product management, order status updates (`PATCH /api/admin/orders/:id/status`), and user role management (`PATCH /api/admin/users/:id/role`).

---

## 2. How Each Feature Was Implemented

- **Backend (`backend/src/`):** Modular Express application (`app.js` + `server.js`) separated into `config/`, `middleware/`, `controllers/`, and `routes/`. All database queries use parameterized SQL (`$1, $2, ...`) to prevent SQL injection, and multi-step order creation uses `withTransaction()` to guarantee atomicity.
- **Frontend (`frontend/src/`):** Single-page React application styled with Tailwind CSS v4. `AuthContext` persists JWT sessions and verifies `/auth/me` on startup; `StoreContext` synchronizes cart and wishlist state; `ProtectedRoute` guards role-specific routes alongside backend enforcement.
- **Verification:** Created an integration test suite in `backend/tests/api.test.js` covering health check, auth & privilege-escalation prevention, RBAC & ownership enforcement, product filters, wishlist/cart stock limits, Razorpay HMAC signature rejection/acceptance, and admin endpoints (`7/7` tests passing via `npm test`, with Cloudinary and Razorpay SDK calls mocked in the test harness), plus a clean production frontend build (`npm run build`).

---

## 3. Challenges Faced & How They Were Solved

1. **Preventing Privilege Escalation & Stale Role Claims**
   - *Challenge:* If a JWT alone is trusted for `req.user.role`, a user promoted or demoted by an Admin would keep their old role until token expiry, and public registration could be abused if `role` is accepted blindly.
   - *Solution:* `POST /api/auth/register` restricts public signups to `'user'` or `'sales'` (never `'admin'`), and `authenticate` middleware fetches the user's current `role` from PostgreSQL on every request.

2. **Preventing Tampered Prices & Fake Payment Callbacks**
   - *Challenge:* Trusting a client-submitted order total or accepting a raw payment success callback without cryptographic verification is insecure.
   - *Solution:* `createRazorpayOrder` calculates totals strictly from database `cart_items` × `products.price`, and `verifyPaymentAndCreateOrder` validates the HMAC-SHA256 signature with `crypto.timingSafeEqual` and checks idempotency on `razorpay_order_id` before saving the order.

3. **Zero-Friction Local PostgreSQL Development vs. Production Render PostgreSQL**
   - *Challenge:* Ensuring identical SQL behavior locally (without requiring a local Postgres installation) and on Render Managed PostgreSQL.
   - *Solution:* Built a unified query/transaction adapter in `backend/src/config/db.js` that uses `pg.Pool` whenever `DATABASE_URL` is configured (production) and falls back to embedded `@electric-sql/pglite` locally when `DATABASE_URL` is absent.

4. **SPA Routing on Vercel**
   - *Challenge:* Direct refreshes on client routes such as `/orders`, `/seller`, or `/admin` on static hosts return `404` without rewrite rules.
   - *Solution:* Added `frontend/vercel.json` rewriting all paths to `/index.html`.

---

## 4. Known Limitations & Pending Items

- **External Service Keys:** Creating new products with image uploads and running live Razorpay checkout modals require valid Cloudinary and Razorpay Test Mode environment variables configured on Render/Vercel (or local `.env`).
- **Live Browser & Production Verification:** After connecting the GitHub repository to Render and Vercel, run a final live end-to-end check (`login -> browse -> cart -> Razorpay test payment -> order history`) and add screenshots to `README.md`.
- **Single-Currency Display:** Prices and Razorpay orders are formatted in `INR`.

---

## 5. Test Credentials

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@example.com` | `Password123!` |
| **Sales Person** | `sales@example.com` | `Password123!` |
| **User** | `user@example.com` | `Password123!` |
