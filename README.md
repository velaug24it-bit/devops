# DevOpsPulse — Cloud Deployment & Incident Management Platform

**DevOpsPulse** is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) SaaS control plane designed to help engineering teams register applications, simulate and track multi-environment deployments, manage production incidents, inspect audit trails, and analyze platform reliability metrics.

> **Assessment Context:** Built as a Software Developer Internship Technical Assessment for **Frigga Cloud Labs**.

---

## 1. Problem Statement

Modern software teams frequently struggle to maintain centralized deployment histories, monitor release outcomes across environments (`Development`, `Testing`, `Staging`, `Production`), coordinate incident response with clear accountability, and measure deployment reliability over time. DevOpsPulse consolidates these workflows into a single authenticated, database-backed control plane.

> **Note on Simulation:** DevOpsPulse simulates cloud deployment workflows (`Pending` → `Running` → `Successful` / `Failed` / `Rolled Back`) safely in MongoDB without provisioning actual AWS, Azure, Kubernetes, or Docker infrastructure.

---

## 2. Core Features

- **Authentication & Session Security:** Registration, login, bcrypt password hashing (12 rounds), short-lived JWT access tokens (`Authorization: Bearer`), HttpOnly refresh token cookies (`/api/auth/refresh`), silent Axios token refresh, logout, profile updates, and password rotation.
- **Operations Dashboard:** 8 real-time KPI cards derived from MongoDB aggregations (Total Applications, Total/Successful/Failed/Running Deployments, Open/Resolved Incidents, Deployment Success Rate), 4 Recharts visualizations, recent deployments table, recent incidents feed, and recent activity timeline.
- **Application Management:** Full CRUD for services with auto-generated unique identifiers (`APP-XXXXXX`), technology stack tags, repository URL validation, search/filtering/sorting/pagination, and an Application Details view showing linked deployments, incidents, and audit history.
- **Simulated Deployment Engine:** State-machine-enforced workflow (`Pending` → `Running` → `Successful` / `Failed`, plus `Rolled Back`), start/completion timestamps, duration calculation, multi-filter search, and delete guards preventing removal of active `Running` runs.
- **Incident Management:** Report incidents linked to applications and optional deployments, assign owners, transition states (`Open` → `Investigating` → `Resolved` → `Closed`), enforce mandatory resolution notes upon resolution, and inspect full incident history.
- **Analytics Module:** Filterable 7, 30, and 90-day reliability windows tracking deployment success rate, daily release & failure trends, incident reporting vs. resolution trends, severity breakdown, environment-wise stats, and application-wise metrics.
- **Centralized Activity Audit Log:** Automatic chronological audit entries for registration, application changes, deployment transitions, and incident lifecycle updates.
- **Modern SaaS UI:** Dark Navy & Light Mode themes, responsive sidebar navigation, loading skeletons, empty states, confirmation modals, debounced search, and toast notifications.

---

## 3. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, JavaScript (ES Modules), Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React, React Hot Toast |
| **Backend** | Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, `express-validator`, `express-rate-limit`, Helmet, CORS, `dotenv` |
| **Database** | MongoDB Atlas |
| **Testing** | Jest, Supertest, `mongodb-memory-server`, Postman |

---

## 4. System Architecture

1. **Client (`client/`):** React SPA with `AuthContext` (in-memory access token + HttpOnly refresh restoration) and `ThemeContext`. Axios request/response interceptors attach Bearer tokens and transparently refresh expired tokens via `POST /api/auth/refresh`.
2. **API Server (`server/`):** Express REST API layered into routes → `express-validator` middleware → JWT auth & ownership checks → controllers → Mongoose models & aggregation pipelines.
3. **Security Layer:** Helmet headers, strict credentialed CORS, recursive MongoDB `$`/`.` key sanitization + `mongoose.set('sanitizeFilter', true)` with `mongoose.trusted(...)` for server-constructed operators, rate-limited auth routes, and per-user record ownership enforcement.

---

## 5. Folder Structure

```text
devopspulse/
├── package.json
├── .gitignore
├── README.md
├── client/
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vercel.json
│   ├── vite.config.js
│   ├── .env.example
│   └── src/
│       ├── components/
│       │   ├── applications/
│       │   ├── charts/
│       │   ├── common/
│       │   ├── deployments/
│       │   └── incidents/
│       ├── context/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── services/
│       ├── utils/
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
└── server/
    ├── config/db.js
    ├── controllers/
    ├── middleware/
    ├── models/
    ├── routes/
    ├── tests/
    ├── utils/
    ├── validators/
    ├── .env.example
    ├── jest.config.js
    ├── package.json
    └── server.js
```

---

## 6. MongoDB Database Schema

- **User:** `name`, `email` (unique), `passwordHash` (`select: false`), `role` (`developer` | `lead` | `admin`), `createdAt`, `updatedAt`.
- **Application:** `identifier` (`APP-XXXXXX`, unique), `name`, `description`, `repositoryUrl`, `technologies` (`[String]`), `environment` (`Development` | `Testing` | `Staging` | `Production`), `owner`, `status` (`Active` | `Inactive` | `Maintenance`), `createdBy` (ref `User`), timestamps.
- **Deployment:** `application` (ref `Application`), `user` (ref `User`), `version`, `environment`, `branch`, `commitId`, `notes`, `status` (`Pending` | `Running` | `Successful` | `Failed` | `Rolled Back`), `startedAt`, `completedAt`, timestamps.
- **Incident:** `incidentId` (`INC-XXXXXX`, unique), `title`, `description`, `application` (ref `Application`), `deployment` (ref `Deployment`, optional), `severity` (`Low` | `Medium` | `High` | `Critical`), `assignedTo`, `status` (`Open` | `Investigating` | `Resolved` | `Closed`), `resolutionNotes`, `createdBy` (ref `User`), `resolvedAt`, timestamps.
- **Activity:** `user` (ref `User`), `action`, `description`, `resourceType` (`Auth` | `Application` | `Deployment` | `Incident`), `resourceId`, `metadata`, `createdAt`.

---

## 7. API Endpoint Documentation

### Health
- `GET /api/health` — Returns service & MongoDB connection state.

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register user (`name`, `email`, `password`, `confirmPassword`). Sets HttpOnly refresh cookie.
- `POST /api/auth/login` — Login (`email`, `password`). Returns `accessToken` + sets HttpOnly refresh cookie.
- `POST /api/auth/refresh` — Issues fresh `accessToken` using HttpOnly refresh cookie.
- `POST /api/auth/logout` — Clears HttpOnly refresh cookie.
- `GET /api/auth/me` — *(Protected)* Returns current user profile.
- `PUT /api/auth/profile` — *(Protected)* Updates user display name.
- `PUT /api/auth/password` — *(Protected)* Changes password after verifying `currentPassword`.

### Applications (`/api/applications`, Protected)
- `GET /api/applications` — Paginated list (`search`, `environment`, `status`, `sortBy`, `sortOrder`, `page`, `limit`).
- `GET /api/applications/:id` — Application details with deployments, incidents, and activity history.
- `POST /api/applications` — Create application.
- `PUT /api/applications/:id` — Update application.
- `DELETE /api/applications/:id` — Delete application and cascading deployments/incidents.

### Deployments (`/api/deployments`, Protected)
- `GET /api/deployments` — Paginated list (`search`, `environment`, `application`, `status`, `startDate`, `endDate`, `sortBy`, `sortOrder`, `page`, `limit`).
- `GET /api/deployments/:id` — Deployment details & activity history.
- `POST /api/deployments` — Create simulated deployment (always initialized as `Pending`).
- `PATCH /api/deployments/:id/status` — Transition status (`Pending` → `Running` → `Successful`/`Failed` → `Rolled Back`).
- `DELETE /api/deployments/:id` — Delete deployment (blocked if `Running`).

### Incidents (`/api/incidents`, Protected)
- `GET /api/incidents` — Paginated list (`search`, `severity`, `status`, `application`, `startDate`, `endDate`, `page`, `limit`).
- `GET /api/incidents/:id` — Incident details & activity timeline.
- `POST /api/incidents` — Report incident.
- `PUT /api/incidents/:id` — Update details or assignment.
- `PATCH /api/incidents/:id/status` — Transition status (`resolutionNotes` required when resolving or closing).

### Dashboard, Analytics & Activities (Protected)
- `GET /api/dashboard/stats` — Aggregated KPIs, 14-day chart series, severity & environment breakdowns, recent deployments/incidents.
- `GET /api/dashboard/recent-activities` — Latest audit log events.
- `GET /api/analytics/deployments?days=7|30|90` — Deployment success rate, daily trends, per-application stats.
- `GET /api/analytics/incidents?days=7|30|90` — Incident resolution rate, MTTR, severity & daily trends.
- `GET /api/analytics/environments?days=7|30|90` — Environment-wise application & deployment breakdown.
- `GET /api/activities` — Searchable, filterable chronological activity log.

---

## 8. Environment Variable Setup

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env` and configure:
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/<database>?retryWrites=true&w=majority
JWT_ACCESS_SECRET=your_strong_random_access_secret
JWT_REFRESH_SECRET=your_strong_random_refresh_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
```

### Frontend (`client/.env`)
Copy `client/.env.example` to `client/.env` when pointing to a remote API:
```env
VITE_API_URL=http://localhost:5000/api
```

---

## 9. Installation & Running Locally

```bash
# 1. Install dependencies for both server and client
npm run install:all

# 2. (Optional) Seed the demo account and realistic example dataset into MongoDB
npm run seed:server

# 3. Start backend Express API (port 5000)
npm run dev:server

# 4. Start frontend Vite dev server (port 5173)
npm run dev:client
```

Open `http://localhost:5173` in your browser.

### Demo Account & Sample Data
- After running `npm run seed:server`, you can click **Demo Login** on `/login` (`demo@devopspulse.dev` / `DemoPass123!`) to explore 6 sample applications, 14 simulated deployments, 6 incidents across all severities, and audit trail events.
- Newly registered accounts can also click **Load Sample Data** from an empty Dashboard (or Settings) via `POST /api/dashboard/seed-demo`.

---

## 10. Testing Instructions

### Automated Backend Suite (Jest + Supertest + MongoDB Memory Server)
```bash
npm run test:server
```
Tests cover registration, duplicate email protection, login/invalid login, HttpOnly cookie refresh, unauthorized access rejection, application CRUD & ownership isolation, deployment state-machine transition enforcement, incident reporting & mandatory resolution notes, dashboard aggregations, analytics, and activity logging.

### Frontend Production Build Verification
```bash
npm run build:client
```

### Postman Manual Verification
1. Set a Postman environment variable `baseUrl = http://localhost:5000/api` and `token`.
2. Send `POST {{baseUrl}}/auth/register` with `{ "name", "email", "password", "confirmPassword" }` — copy `accessToken` into `{{token}}` (Postman automatically stores the `devopspulse_rt` HttpOnly cookie).
3. Configure **Authorization → Bearer Token → `{{token}}`** at collection level.
4. Test `POST /applications`, `GET /applications`, `PUT /applications/:id`.
5. Test `POST /deployments` (verify status is `Pending`), `PATCH /deployments/:id/status` with `Running` then `Successful` (and confirm `Pending` → `Successful` returns `400`).
6. Test `POST /incidents`, `PATCH /incidents/:id/status` with `Resolved` without `resolutionNotes` (returns `400`), then retry with `resolutionNotes` (`200`).
7. Verify `GET /dashboard/stats`, `GET /analytics/deployments?days=30`, and `GET /activities`.

---

## 11. Screenshots

### Authentication & Sign-In
![DevOpsPulse Authentication Page](docs/screenshots/login.jpg)

### Operations Dashboard — Live KPIs Overview
![DevOpsPulse Operations Dashboard Overview](docs/screenshots/dashboard-overview.png)

### Operations Dashboard — Reliability & Deployment Charts
![DevOpsPulse Dashboard Charts](docs/screenshots/dashboard-charts.png)

### Incident Management & Triage
![DevOpsPulse Incidents Management](docs/screenshots/incidents.jpg)

---

## 12. Deployment Instructions (Vercel + Render + MongoDB Atlas)

### 1. MongoDB Atlas
- Create/use a cluster, whitelist Render's outbound IPs (or `0.0.0.0/0` for dynamic Render IPs with strong DB user credentials), and copy the `MONGODB_URI`.

### 2. Backend on Render
- Create a **Web Service** pointing to this repository with Root Directory `server`.
- Build Command: `npm install`
- Start Command: `npm start`
- Environment Variables:
  - `NODE_ENV=production`
  - `MONGODB_URI=<your-atlas-uri>`
  - `JWT_ACCESS_SECRET=<strong-random-64-char-secret>`
  - `JWT_REFRESH_SECRET=<strong-random-64-char-secret>`
  - `CLIENT_URL=<your-vercel-production-url>`
  - `COOKIE_SECURE=true`
  - `COOKIE_SAME_SITE=none` (required when frontend and backend are on different domains so HttpOnly refresh cookies flow over HTTPS)

### 3. Frontend on Vercel
- Import the repository in Vercel with Root Directory `client`.
- Framework Preset: **Vite** (`npm run build`, output directory `dist`).
- `client/vercel.json` is included to rewrite SPA routes to `/index.html`.
- Environment Variable:
  - `VITE_API_URL=<your-render-backend-url>/api`

---

## 13. Known Limitations

- Deployments are **simulated** state transitions in MongoDB and do not execute real CI/CD runners, Docker builds, or Kubernetes rollouts.
- Incident assignees are stored as display names/strings rather than cross-user team invitations (records are strictly scoped per user account for data isolation).
- Cross-origin HttpOnly refresh cookies in production require HTTPS on both Vercel and Render with `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none`.

---

## 14. AI-Assisted Development Notes (Code0 / Gemini)

- Architectural scaffolding, REST API validation, state-machine transition guards, MongoDB aggregation pipelines, and Jest/Supertest verification suites were built iteratively module-by-module.
- During backend integration testing, Mongoose 8's global `sanitizeFilter: true` option flagged internal `$ne`/`$in`/`$gte` query operators; this was resolved cleanly by wrapping server-constructed operators in `mongoose.trusted(...)` while preserving strict sanitization on all untrusted inputs.
