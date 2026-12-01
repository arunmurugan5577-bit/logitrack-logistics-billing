# LogiTrack – Logistics Billing & Live Tracking

Web application for a logistics / transport company:

- **Quotation** – client, from → to, vehicle rent, labour, material cost, GST → PDF / WhatsApp
- **Booking (shipment)** – vehicle + driver, pickup/drop points, tracking number
- **Billing (one screen)** – packing, loading, unloading, transport, tracking, labour, material, other charges, GST, payments
- **Live tracking** – driver's phone sends GPS; office sees all vehicles on a live map
- **Client tracking website** – client enters tracking number and watches the vehicle move live
- **Dashboard & reports** – revenue, outstanding, vehicle-wise, quotations; Excel export

| Part | Technology |
|---|---|
| Backend | Java 21, Spring Boot 3.5, Spring Security (JWT), JPA/Hibernate, WebSocket (STOMP), OpenPDF, Apache POI |
| Database | PostgreSQL (H2 in-memory for demo / tests) |
| Frontend | Angular 20, Bootstrap 5, Leaflet + OpenStreetMap, @stomp/stompjs |

```
logitrack-logistics-billing/
├── backend/    Spring Boot API (port 8080)
└── frontend/   Angular app (port 4200 in development)
```

---

## 1. Requirements

- Java 21 (JDK)
- Node.js 20+ and npm
- PostgreSQL 13+ (not needed for the quick demo)
- Maven is **not** required – the project includes the Maven wrapper (`mvnw.cmd`)

## 2. Quick demo (no PostgreSQL)

Terminal 1 – backend with the in-memory demo database (data is lost when it stops):

```powershell
cd backend
.\run-dev.cmd h2
```

Terminal 2 – frontend:

```powershell
cd frontend
npm install
npm start
```

Open <http://localhost:4200>

- Public website: `http://localhost:4200/`
- Staff login: `http://localhost:4200/login` → **admin / admin123** (change it in Settings after first login)

Demo data is created on first start (3 clients, 3 vehicles, 2 drivers, 7 locations, 1 booking).
The sample tracking number is printed in the backend log (`Sample tracking number: TRK...`).

## 3. Run with PostgreSQL

Create a database user and database once (recommended – the app does not need the `postgres` superuser):

```powershell
cd backend
Copy-Item setup-db.example.sql setup-db.sql                       # then edit the password in it
Copy-Item application-local.example.yml application-local.yml     # same password + a long random JWT secret
& 'C:\Program Files\PostgreSQL\15\bin\psql.exe' -h localhost -U postgres -d postgres -f setup-db.sql
.\run-dev.cmd
```

`application-local.yml` and `setup-db.sql` are git-ignored, so passwords never get committed.
The new `logitrack` database appears in pgAdmin under your local server (right-click **Databases → Refresh**).

Alternatively, set the connection with environment variables:

```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5432/logitrack"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "your-password"
cd backend
.\run-dev.cmd
```

Tables are created/updated automatically on start (`spring.jpa.hibernate.ddl-auto=update`).

### Configuration (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `DB_URL` / `DB_USERNAME` / `DB_PASSWORD` | `jdbc:postgresql://localhost:5432/logitrack`, `postgres`, `postgres` | Database |
| `JWT_SECRET` | demo value | **Set a long random value in production** (min 32 chars) |
| `PORT` | 8080 | Backend port |
| `CORS_ORIGINS` | `*` | Allowed browser origins, e.g. `https://track.mycompany.in` |
| `SEED_DEMO_DATA` | `true` | Create demo clients/vehicles on an empty database. Set `false` for production |
| `BACKEND_URL` (frontend dev only) | `http://localhost:8080` | Where `npm start` proxies `/api` and `/ws` |

> **Windows note:** if your user folder has a space (e.g. `C:\Users\Arun M`), call the wrapper through
> `run-dev.cmd` (it handles this), or set `MAVEN_USER_HOME` to a path without spaces before running `mvnw.cmd`.

## 4. How the live tracking works

1. Office creates a **booking** (from a quotation or directly), assigns vehicle + driver and sets pickup/drop on the map.
2. On the booking page click **Send to driver** (WhatsApp) – the driver gets a secret link `/driver/<token>`.
3. Driver opens the link on the phone and taps **START TRIP** → the phone sends GPS every ~10 s.
   The driver can also mark Packed / Loaded / Unloaded / Delivered.
4. Click **Send to client** – the client gets `/track/<TRACKING-NO>` and sees the vehicle moving live,
   the route travelled, status steps and history.
5. The office sees every active vehicle on **Live Tracking**.

No phone? Use **Start simulation** on the booking page – it drives the vehicle from pickup to drop for demos.

**Important:** phone browsers only allow GPS on **HTTPS** pages (or `localhost`). For real use, host the
application on a domain with an SSL certificate (see deployment below). For a quick phone test from your PC you
can use a tunnel such as `cloudflared tunnel --url http://localhost:4200` and open the https link it prints.

## 5. Free hosting: Render (app) + Neon (database)

The repo contains a `Dockerfile` (builds Angular + Spring Boot into one container) and a `render.yaml` blueprint.

1. **Neon** (<https://neon.com>, sign in with GitHub) → New project, region *AWS US East 2 (Ohio)* (keep it in the same
   region as `region:` in `render.yaml`) → **Connect** → copy the **connection string** (`postgresql://...neon.tech/neondb?sslmode=require`).
2. **Render** (<https://render.com>, sign in with GitHub) → **New → Blueprint** → select this repository →
   paste the Neon connection string into `DATABASE_URL` → **Apply**. `JWT_SECRET` is generated automatically.
3. The first build takes ~5–10 minutes. The site is then live at `https://logitrack-xxxx.onrender.com`
   (HTTPS included, so the driver GPS page works on phones).
4. Log in as `admin / admin123` and **change the password immediately**. Set `SEED_DEMO_DATA=false` in Render
   once you start using real data.

Free-plan notes: the Render service sleeps after 15 minutes without visitors and takes about a minute to wake up;
Neon's free database sleeps after 5 minutes idle and wakes in about a second. Every push to `main` redeploys automatically.

## 6. Production build & deployment (own server)

Build the frontend and bundle it into the backend so one server serves everything:

```powershell
.\build-prod.ps1
java -jar backend\target\logitrack-backend-1.0.0.jar
```

Or with Docker: `docker build -t logitrack .` then `docker run -p 8080:8080 -e DATABASE_URL=postgresql://... logitrack`.

The app is then available at `http://<server>:8080/` (website, staff app, driver page and API).
Put it behind Nginx / Caddy / IIS with HTTPS (Let's Encrypt), and make sure WebSocket upgrade is allowed for `/ws`.

Production checklist:

- [ ] Strong `JWT_SECRET`, real `DB_PASSWORD`, `SEED_DEMO_DATA=false`
- [ ] Change the `admin` password, create staff users (Users menu)
- [ ] Fill **Settings** – company name, GSTIN, address, logo, bank details, terms (printed on PDFs)
- [ ] Update **Charge Rates** (default packing/loading/unloading/tracking amounts used to pre-fill bills)
- [ ] HTTPS enabled (required for driver GPS)
- [ ] Regular PostgreSQL backups (`pg_dump`)

## 7. Tests

```powershell
cd backend
.\mvnw.cmd test
```

`ApiFlowTest` runs the full flow on H2: login → quotation → PDF → booking → driver GPS → public tracking →
invoice from booking → payment → dashboard → Excel report. `BillCalculatorTest` checks GST/rounding and amount in words.

## 8. Main API endpoints

| Area | Endpoint |
|---|---|
| Auth | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password` |
| Masters | `/api/clients`, `/api/vehicles`, `/api/drivers`, `/api/places`, `/api/charges`, `/api/users` (admin) |
| Settings | `GET/PUT /api/settings`, `GET /api/public/company` |
| Quotations | `/api/quotations`, `PATCH /{id}/status`, `POST /{id}/convert-to-shipment`, `GET /{id}/pdf` |
| Shipments | `/api/shipments`, `POST /{id}/status`, `GET /{id}/events`, `GET /{id}/route`, `GET /{id}/driver-link`, `GET /live`, `POST /{id}/simulation/start`, `POST /{id}/simulation/stop` |
| Invoices | `/api/invoices`, `GET /template`, `GET /api/shipments/{id}/invoice-template`, `POST /{id}/payments`, `POST /{id}/cancel`, `GET /{id}/pdf` |
| Driver (no login) | `GET /api/driver/{token}`, `POST /start`, `/stop`, `/location`, `/status` |
| Public tracking | `GET /api/public/track/{trackingNumber}` |
| Reports | `GET /api/dashboard`, `GET /api/reports/{type}` and `/api/reports/{type}/excel?from=&to=` where type = sales, quotations, vehicles, outstanding |
| WebSocket | `/ws` (STOMP) – `/topic/track/{trackingNumber}` (public), `/topic/fleet` (staff JWT required) |

## 9. Not included in version 1

SMS / WhatsApp API auto-notifications, native Android driver app, hardware GPS device integration,
online payment gateway, Tally export, place-name search (geocoding). These can be added later.
