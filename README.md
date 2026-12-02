# CatalogX — Intelligent Product Catalog Management Platform

> Architectural Product Catalog Management & Commerce Platform by **Raghunandan Infotech** (Gondal 360311, India).

CatalogX is a full-stack SaaS-grade Product Catalog Management platform combining an editorial customer-facing **Public Product Catalogue** with a role-protected **Admin Studio** backed by **MongoDB Atlas**, **Mongoose aggregation pipelines**, **Express.js**, and **React + TypeScript**.

---

## 01. Project Objectives & Mandatory Requirements

1. **RESTful API for Product Catalog Management** — Full versioned `/api/v1` API with CRUD, soft delete, recovery, duplication, bulk operations, categories, collections, inventory, media, and settings.
2. **Search by Product Name & Category** — Real backend case-insensitive search across product name, category name/slug, SKU, brand, tags, and short description with escaped regex, 300ms frontend debouncing, abortable requests, and URL query synchronization.
3. **Server-Side Pagination** — Database-level `$skip` and `$limit` inside MongoDB `$facet` aggregation pipelines with deterministic `_id` tie-breaker sorting, configurable page sizes (`12`, `24`, `48`, max `100`), and full pagination metadata.
4. **MongoDB Aggregation Pipelines** — Production `Model.aggregate()` pipelines for discovery/faceting, overview valuation, category price/stock stats, stock availability buckets, price bands, monthly creation trends, completeness bands, and engagement timelines.
5. **API Security & Input Validation** — Helmet headers, restricted CORS, JWT access + HttpOnly refresh session rotation, RBAC (`admin`, `catalog_manager`, `inventory_manager`, `viewer`), bcryptjs hashing, Zod validation, NoSQL `$`-key sanitization, and Express Rate Limit.

---

## 02. System Architecture & Folder Structure

```text
CatalogX/
├── backend/
│   ├── scripts/
│   │   ├── init-admin.ts          # Secure CLI admin initialization
│   │   └── seed.ts                # Idempotent MongoDB demo dataset seeder
│   ├── src/
│   │   ├── aggregations/          # MongoDB aggregation pipeline builders
│   │   ├── config/                # Env validation, MongoDB Atlas, Cloudinary, OpenAPI
│   │   ├── controllers/           # Thin HTTP request/response handlers
│   │   ├── middleware/            # Auth, RBAC, Zod validation, rate-limit, multer, error handler
│   │   ├── models/                # Mongoose schemas & indexes
│   │   ├── routes/                # Versioned /api/v1 routers
│   │   ├── services/              # Business logic, atomic inventory, analytics, insights, CSV/XLSX
│   │   ├── tests/                 # Supertest + mongodb-memory-server integration suite
│   │   ├── utils/                 # AppError, regex escaping, slugify, health score calculator
│   │   ├── app.ts                 # Express application factory
│   │   └── server.ts              # Production server entrypoint
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/            # UI primitives, PublicProductCard, CommandPalette, ProtectedRoute
│   │   ├── hooks/                 # useAuth, useCatalogPreferences, useDebounce
│   │   ├── layouts/               # PublicLayout, AdminLayout (responsive off-canvas sidebar)
│   │   ├── pages/
│   │   │   ├── public/            # Home, Catalog, Collections, Category, ProductDetail, Compare, Wishlist
│   │   │   └── admin/             # Dashboard, Products, 6-Step Wizard, Inventory, Pricing, Media, PDF Builder, Insights, Analytics, Reports, Activity, Developer Centre, Recovery, Settings, Help
│   │   ├── services/              # Fetch API client with refresh rotation & abort support
│   │   ├── styles/                # Design tokens (CSS variables) + Tailwind CSS
│   │   ├── tests/                 # Vitest + Testing Library frontend tests
│   │   └── utils/                 # Formatting & WhatsApp enquiry link builder
│   └── .env.example
├── postman/
│   ├── CatalogX.postman_collection.json
│   └── CatalogX.postman_environment.json
├── render.yaml                    # Render Web Service deployment blueprint
├── vercel.json                    # Vercel SPA deployment configuration
└── package.json                   # Monorepo workspace scripts
```

---

## 03. Local Installation & Setup

### Prerequisites
- Node.js **20+ LTS** (tested on Node v24.14.1)
- A **MongoDB Atlas** cluster connection string (`MONGODB_URI`)
- Optional: **Cloudinary** account for direct image uploads (validated HTTPS URLs work out of the box if Cloudinary credentials are omitted)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables

Create `backend/.env` from `backend/.env.example`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/catalogx?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-chars
CLIENT_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
APP_PUBLIC_URL=http://localhost:5173
```

Create `frontend/.env` from `frontend/.env.example`:
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

> **Note:** Never commit `.env` files. If `MONGODB_URI` or `JWT_SECRET` is missing, the backend will intentionally fail startup with setup instructions rather than falling back to mock data.

### 3. Initialize the First Administrator
CatalogX does **not** expose public admin registration. Create your first admin via the CLI:
```bash
npm --workspace=backend run init-admin -- --email admin@yourstudio.com --password YourStrongPassword123 --name "Studio Admin"
```
*(Or run `npm run init-admin` interactively.)*

### 4. Seed Demonstration Catalog (Optional, Idempotent)
```bash
npm run seed
```
This safely inserts demonstration categories, collections, and products into MongoDB without overwriting existing records.

### 5. Run Development Servers
In two terminals:
```bash
npm run dev:backend
npm run dev:frontend
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/v1`
- Swagger UI: `http://localhost:5000/api/v1/docs`

---

## 04. MongoDB Aggregation Pipelines

All advanced queries execute directly in MongoDB via `Model.aggregate()` (`backend/src/aggregations/`):

1. **Product Discovery + Faceted Pagination (`buildProductDiscoveryPipeline`)**:
   - Stages: `$match` (base status/price/brand/stock) → `$lookup` (`categories` & `collections`) → `$unwind` → `$addFields` (`discountAmount`, `discountPercentage`, `stockStatus`, `grossMargin`) → `$match` (escaped regex search across product name, category name/slug, SKU, brand, tags) → `$facet` (`items` with `$sort` + `$skip` + `$limit` + `$project` stripping private fields on public requests; `totalCount`; `categoryFacets`; `brandFacets`; `priceRange`).
   - Sample query: `GET /api/v1/public/products?search=lamp&category=lighting&minPrice=5000&sort=price_asc&page=1&limit=12`

2. **Overview Inventory & Valuation (`buildOverviewSummaryPipeline`)**:
   - Uses `$match` + `$group` with `$cond` and `$multiply` to compute total products, published/draft/archived counts, total stock units, inventory cost value, potential retail value, low-stock/out-of-stock counts, and average health score.

3. **Category Breakdown (`buildCategoryBreakdownPipeline`)**:
   - Groups by `categoryId`, joins `categories` via `$lookup`, and computes `productCount`, `avgPrice`, `minPrice`, `maxPrice`, `totalStockUnits`, and `potentialRetailValue`.

4. **Inventory Distribution (`buildInventoryDistributionPipeline`)**:
   - Categorizes SKUs into `Healthy Stock`, `Low Stock`, and `Out of Stock` with `$cond` and aggregates unit totals and valuations.

5. **Price Distribution (`buildPriceDistributionPipeline`)**:
   - Uses `$switch` to bucket products into INR bands and compute average gross margin per band.

6. **Monthly Creation Trends (`buildProductCreationTrendPipeline`)**:
   - Uses `$dateToString` (`%Y-%m`) to calculate monthly creation and publication velocity.

7. **Product Completeness (`buildCompletenessReportPipeline`)**:
   - Groups products into health score bands (`Excellent 85-100`, `Good 60-84`, `Needs Work 40-59`, `Critical <40`).

8. **Engagement Timeline (`buildEventTimelinePipeline`)**:
   - Aggregates `ProductEvent` records (`view`, `enquiry_click`, `share`, `qr_scan`) by date.

---

## 05. API Endpoint Reference (`/api/v1`)

| Module | Endpoints |
| :--- | :--- |
| **System** | `GET /health`, `GET /docs`, `GET /docs.json` |
| **Auth** | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `GET/POST /auth/users`, `PATCH /auth/users/:id` |
| **Public** | `GET /public/products`, `GET /public/products/:slug`, `GET /public/categories`, `GET /public/collections`, `GET /public/collections/:slug`, `GET /public/settings`, `POST /public/events` |
| **Products** | `GET /products`, `POST /products`, `GET /products/:id`, `PUT/PATCH /products/:id`, `DELETE /products/:id`, `DELETE /products/:id/permanent`, `POST /products/:id/duplicate`, `POST /products/:id/restore`, `PATCH /products/:id/status`, `POST /products/bulk`, `GET /products/import/template`, `POST /products/import/preview`, `POST /products/import/commit` |
| **Categories & Collections** | `GET/POST /categories`, `GET/PATCH/DELETE /categories/:id`, `GET/POST /collections`, `PATCH/DELETE /collections/:id` |
| **Inventory** | `GET /inventory`, `POST /inventory/adjustments`, `GET /inventory/history` |
| **Analytics** | `GET /analytics/overview`, `GET /analytics/categories`, `GET /analytics/inventory`, `GET /analytics/price-distribution`, `GET /analytics/product-trends`, `GET /analytics/engagement` |
| **Operations** | `GET /insights`, `GET /media`, `POST /media/upload`, `POST /media/url`, `DELETE /media/:id`, `GET /reports/preview`, `GET /reports/export`, `GET /audit-logs`, `GET /recovery`, `GET/PATCH /settings`, `GET /developer/aggregations`, `POST /developer/aggregations/run` |

---

## 06. Automated Testing & Postman QA

### Run Backend Integration Tests (Supertest + MongoDB Memory Server)
```bash
npm run test:backend
```

### Run Frontend Tests (Vitest + React Testing Library)
```bash
npm run test:frontend
```

### Run Typecheck, Lint & Production Build
```bash
npm run typecheck
npm run lint
npm run build
```

### Postman Collection
1. Import `postman/CatalogX.postman_collection.json` and `postman/CatalogX.postman_environment.json`.
2. Fill in `adminEmail` and `adminPassword` in your local Postman environment (never commit credentials).
3. Run the collection with **Collection Runner** to execute automated assertions across auth, RBAC, CRUD, search, pagination, validation, and MongoDB aggregation endpoints.

---

## 07. Deployment (Render & Vercel)

### Backend on Render (`render.yaml`)
- **Root Directory**: `backend`
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/v1/health`
- Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `APP_PUBLIC_URL`, and optional `CLOUDINARY_*` variables in Render Dashboard.

### Frontend on Vercel (`vercel.json` / `frontend/vercel.json`)
- **Root Directory**: `frontend`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variable**: `VITE_API_BASE_URL=https://<your-render-api>.onrender.com/api/v1`
- SPA rewrites are configured in `frontend/vercel.json` so refreshing nested routes (e.g. `/catalog`, `/admin/products`) works seamlessly.

---

## 08. Security Considerations & Known Limitations

- **Cloudinary Optional Fallback**: Direct binary image upload (`POST /api/v1/media/upload`) requires `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. When unconfigured, the endpoint returns `503` and the Media Library UI disables binary upload while allowing validated `https://` image URLs.
- **No Checkout/Payments**: CatalogX is intentionally scoped to catalog governance, discovery, comparison, QR passports, PDF generation, and WhatsApp enquiry initiation.
- **Cold Starts**: On free hosting tiers (Render), the first API request after inactivity may take a few seconds; frontend queries display loading skeletons and retry controls without artificial keep-alive traffic.

---

## 09. License & Copyright

Released under the [MIT License](./LICENSE).

Copyright © 2026 **Raghunandan Infotech**, Gondal 360311, India.
Repository: https://github.com/Manthan-Makwana/CATLOGX.git
