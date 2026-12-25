# FM Lodge

A hotel booking platform with three separate frontends — **User**, **Admin**, and **Controller**
— sharing one backend and one database.

```
┌────────────────┐  ┌─────────────────┐  ┌──────────────────────┐
│  User Frontend │  │  Admin Frontend │  │  Controller Frontend │
│   (React/Vite) │  │   (React/Vite)  │  │     (React/Vite)     │
└───────┬────────┘  └────────┬────────┘  └──────────┬───────────┘
        │                    │                       │
        └────────────────────┼───────────────────────┘
                              │
                    ┌─────────▼──────────┐
                    │   Shared Backend   │
                    │  (Node + Express)  │
                    └─────────┬──────────┘
                              │
                    ┌─────────▼──────────┐
                    │     PostgreSQL     │
                    └────────────────────┘
```

## What's in each piece

- **backend/** — Express REST API, the only thing that touches the database. All three
  frontends call this over HTTP.
- **user-frontend/** — the public-facing hotel site: Home, About, Services (rooms, drinks,
  food), News & Updates, Contact, Profile. Each tab is its own route/page.
- **admin-frontend/** — internal dashboard for hotel staff: manage rooms, see in-house guests,
  process orders, respond to feedback, post news. Price changes and new/removed rooms are
  submitted for controller approval rather than applied directly.
- **controller-frontend/** — internal dashboard for the controller role: approve or reject
  the admin's pending requests, see room occupancy, and view revenue/traffic reports.

All three frontends are independent React apps with their own `package.json` — they only
share data through the backend's API, never through code.

## Local development

You'll need Node.js 18+ and a PostgreSQL database (local or hosted).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# edit .env with your local Postgres credentials, or set DATABASE_URL directly
npm run migrate   # creates tables
npm run seed      # optional: adds sample rooms, services, news
npm run dev        # starts on http://localhost:4000
```

### 2. Frontends

Each frontend runs independently. In separate terminals:

```bash
cd user-frontend && npm install && cp .env.example .env && npm run dev   # http://localhost:5173
cd admin-frontend && npm install && cp .env.example .env && npm run dev  # http://localhost:5174
cd controller-frontend && npm install && cp .env.example .env && npm run dev  # http://localhost:5175
```

Each `.env` points `VITE_API_URL` at your backend (`http://localhost:4000` by default).

## Deploying to Render

This repo includes a `render.yaml` Blueprint that provisions everything in one go:

1. Push this folder to a GitHub repository.
2. In the Render dashboard, choose **New > Blueprint** and point it at your repo.
3. Render will create:
   - A free PostgreSQL database (`fm-lodge-db`)
   - The backend as a Web Service (`fm-lodge-backend`)
   - Three Static Sites: `fm-lodge-user`, `fm-lodge-admin`, `fm-lodge-controller`
4. After the first deploy, open the backend's **Shell** tab in Render and run:
   ```bash
   npm run migrate
   npm run seed   # optional
   ```
5. If your service URLs differ from the defaults in `render.yaml` (Render appends a random
   suffix in some cases), update:
   - `ALLOWED_ORIGINS` on `fm-lodge-backend` to match your actual frontend URLs
   - `VITE_API_URL` on each frontend to match your actual backend URL
   then trigger a redeploy of the affected services.

### Why PostgreSQL

Render's free tier includes managed PostgreSQL out of the box, with no managed MongoDB
option — so Postgres is the simpler path to a fully-hosted, no-extra-cost setup.

## Notes on the approval workflow

Per the project brief: the **Admin** can manage rooms and see all activity, but cannot
directly change a room's price or add/remove rooms. Those actions go into a pending queue
(`approval_requests` table) that only the **Controller** can approve or reject. Once
approved, the change applies immediately on the live site.

## Authentication

The Admin and Controller dashboards are protected by a login system — nobody can reach
either one without a valid username and password.

- **The Controller is the only role that can create Admin accounts.** This matches the
  brief's "controller regulates everything" rule.
- **First-time setup**: since there's no controller account when the database is brand new,
  there's a one-time bootstrap route. Call it once (e.g. with `curl`, or a tool like
  Postman/Insomnia) right after running migrations:

  ```bash
  curl -X POST https://your-backend-url.onrender.com/api/auth/bootstrap-controller \
    -H "Content-Type: application/json" \
    -d '{"username":"yourname","email":"you@example.com","password":"a-strong-password","full_name":"Your Name"}'
  ```

  This route automatically refuses to run again once a controller account exists, so it's
  safe to leave in place.
- Once logged in as controller, use the **Manage Admins** page in the Controller panel to
  create admin accounts for hotel staff.
- **Forgot password**: email delivery is not connected yet, so reset codes are **not** shown
  to anyone. If an admin forgets their password, the controller sets a new one from
  **Manage admins -> key icon**. Staff can change their own username, email and password
  under **My account**. (For local testing only, start the server with
  `ALLOW_DEV_RESET_CODE=true` to see reset codes in the API response.)
- Set a real `JWT_SECRET` environment variable in production — `render.yaml` already
  generates one automatically for the backend service.

## Room photos

Admins can attach up to **7 photos per room** (enforced both in the Admin UI and on the
backend, so the limit holds regardless of how the request is made). Photos are stored as
image URLs — paste a link per photo field. Real file upload from the admin's device would
require persistent storage, which Render's free tier doesn't include by default; this can
be added later with a service like Cloudinary or an S3-compatible bucket if needed.

## Guest accounts (separate from staff accounts)

For now, guests are identified by phone number (an ID is generated automatically, e.g.
`FM-0001`). Creating a full account with email/password or Google sign-in is optional and
stubbed for future upgrade — see `backend/src/routes/customers.js`. This is separate from
the staff login system described above.

## FM Lodge: payments, Google sign-in and site settings

### Mobile payments with Selcom
Guests can pay for a room right after booking: the site sends a mobile-money PIN prompt to their
phone through Selcom, then confirms the result with Selcom before marking the room paid.
Guests can still choose "Pay later at the front desk".

1. Open a Selcom merchant / checkout API account and get your **API key, API secret and vendor (till) number**.
2. In Render -> `fm-lodge-backend` -> Environment, add `SELCOM_API_KEY`, `SELCOM_API_SECRET`,
   `SELCOM_VENDOR`, and set `SELCOM_BASE_URL` to the gateway URL Selcom gives you
   (test first, live later). Set `PUBLIC_BACKEND_URL` to your backend's own URL.
3. Ask Selcom to confirm the payment notification URL: `https://<your-backend>/api/payments/webhook`.
   (The site also checks payment status itself every few seconds, so it works even without this.)
4. Test with Selcom's test credentials before going live. With no keys set, guests simply see
   "pay at the front desk".

Room bookings only for now; drink and food orders are still paid on delivery.

### "Continue with Google" for guests
1. Google Cloud Console -> APIs & Services -> Credentials -> **Create OAuth client ID** (type: Web application).
2. Under **Authorized JavaScript origins** add your guest site URL (for example `https://fm-lodge-user.onrender.com`).
3. Copy the Client ID. Set it as `GOOGLE_CLIENT_ID` on the backend **and** as `VITE_GOOGLE_CLIENT_ID`
   on the guest site (`fm-lodge-user`), then redeploy both.
Until both are set, the Google button stays hidden.

### Site settings (Admin panel -> Site settings)
Admins can change the homepage slogan, rotating homepage photos (up to 7), the year shown in the footer
(leave empty for the current year), the contact phone and the location. Admins can upload photos for
the homepage, rooms and news posts with Cloudinary. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`
and `CLOUDINARY_API_SECRET` in the backend environment to enable uploads.

### Database changes apply automatically
The backend now updates its own database tables every time it starts, so no Shell or manual
`npm run migrate` is needed after a deploy.

### First controller account
Open `/setup` on the Controller site (or just open the site; it redirects there) to create the
first controller. Usernames are not case-sensitive, so phone auto-capitalisation no longer breaks sign-in.

### Moving to a new computer
```
git clone https://github.com/<your-account>/fm-lodge.git
```
Copy the contents of this project over the cloned folder, then `git add .`, `git commit`, `git push`.
Render redeploys automatically.
