# Deploy: Stayora (Render backend + Flask landing + Vercel frontend)

Domains:

| Piece | Domain | Host |
|-------|--------|------|
| Landing page | `stayora.va7.dev` | **Render / any Python host (Flask)** |
| App (React SPA) | `stayoraapp.va7.dev` | **Vercel** |
| Backend (Django) | `staylorabackend.va7.dev` | **Render** |

One Vercel project (the SPA) and two Python services (Django API + the Flask landing site).

---

## 1) Backend → Render

### Runtime
- **Environment:** Python
- **Python version:** `3.12` (Django 6 needs ≥3.12; insightface/onnxruntime need a recent one)
- **Root directory:** `pg-management-system/backend`

### Build command
```bash
pip install -r requirements.txt
```

### Start command
```bash
python manage.py migrate --noinput && python manage.py collectstatic --noinput && gunicorn core.wsgi:application --bind 0.0.0.0:$PORT --workers 1 --timeout 180
```
> `--workers 1` on purpose: insightface/onnxruntime load face models into RAM per worker, so 2+ workers on a small instance will OOM.

### Environment variables (Render → Environment tab)

| Key | Value | Notes |
|-----|-------|-------|
| `DJANGO_SECRET_KEY` | *(generate one)* | **Secret.** Generate: `python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"` |
| `DJANGO_DEBUG` | `0` | Keep `0` in production. Only `1` for local debugging. |
| `DJANGO_ALLOWED_HOSTS` | `staylorabackend.va7.dev,<your-service>.onrender.com` | Add Render's own `*.onrender.com` host too, else the default URL 400s. |
| `CORS_ALLOWED_ORIGINS` | `https://stayoraapp.va7.dev,https://stayora.va7.dev` | App is the one that actually calls the API; landing is included only so it's ready if you ever add API calls there. |
| `CSRF_TRUSTED_ORIGINS` | `https://staylorabackend.va7.dev` | Needed for Django admin + any form POST over HTTPS. |
| `DATABASE_URL` | *(paste from `backend/.env`)* | **Your DB is already on Supabase**: `aws-1-ap-south-1.pooler.supabase.com:6543`. Do **not** create a Render Postgres. |
| `RAZORPAY_KEY_ID` | *(paste from `backend/.env`)* | **Required**: billing 500s without it. Use the **test** key until payments are verified, then swap for the live key. |
| `RAZORPAY_KEY_SECRET` | *(paste from `backend/.env`)* | **Secret.** Used only server-side to create orders and verify signatures. Never exposed to the browser. |
| `RAZORPAY_CURRENCY` | `INR` | Optional: already the default. |
| `SMS_API_KEY` | *(paste from `backend/.env`)* | Only needed if/when phone-OTP signup is enabled. Harmless to leave unset today. |
| `FRONTEND_URL` | `https://stayoraapp.va7.dev` | Read by `core/settings.py` → the Unfold admin logo. Default is already this value; set it explicitly so it never silently falls back to localhost. |
| `REDIS_URL` | *(optional: Upstash / Render Redis)* | Leave blank → Django falls back to LocMem cache (fine for a single instance). |
| `DJANGO_LOG_LEVEL` | `INFO` | Optional. |
| `DJANGO_SECURE_SSL_REDIRECT` | `1` | Default `1`. Set `0` only if you ever need plain-HTTP access. |
| `DJANGO_SECURE_HSTS_SECONDS` | `31536000` | 1 year. Lower it (e.g. `0`) if you are not certain every asset serves over HTTPS yet. |
| `MEDIA_ROOT` | `/opt/render/project/src/pg-management-system/backend/media` | **Only if** you attach a Render Persistent Disk mounted at that path. Otherwise leave unset (defaults to a local folder) and accept that face photos reset on redeploy. |

> ⚠️ **None of these values are in git** (`backend/.env`, `frontend/.env*` are gitignored): a
> fresh clone or a CI build has *only* what you type into the Render/Vercel dashboards. Set them
> there before the first deploy — the code's built-in defaults are dev fallbacks, not a config.

### Static files (admin CSS)
`collectstatic` runs in the start command and **WhiteNoise serves the result from the app itself**: no CDN or S3 bucket needed. With `DJANGO_DEBUG=0` this is what keeps the Django admin / Unfold styles loading; if you ever see an unstyled admin, `collectstatic` did not run.

### Local `.env` vs Render
Your local `backend/.env` has `DJANGO_DEBUG=1` so the dev server serves static files directly. Render must keep `DJANGO_DEBUG=0`. Everything else can be copied over verbatim.

### Database: it's Supabase, keep it
Your `DATABASE_URL` points at **Supabase** (AWS `ap-south-1`, port `6543` = the IPv4 **transaction pooler**: which is exactly the right endpoint for an external host like Render).

1. Do **not** create a Render PostgreSQL instance.
2. Copy `DATABASE_URL` out of your local `backend/.env` and paste it into Render's `DATABASE_URL` env var. It's gitignored, so Render cannot see it: you must paste it manually.
3. Redeploy. `migrate` runs against the **same** Supabase DB, so if it's already migrated this is a no-op.

> **Port 6543 vs 5432:** keep `6543`. The `5432` direct connection is IPv6-only and Render dynos frequently can't reach it: connection timeouts are the classic symptom.

### Optional: create the admin user
Set these, then run the service once (or run `create_superuser.py` from Render Shell):
```
DJANGO_SUPERUSER_USERNAME=admin
DJANGO_SUPERUSER_EMAIL=you@example.com
DJANGO_SUPERUSER_PASSWORD=<strong-password>
```

---

## 2) Frontend → Vercel

### Project settings
- **Root directory:** `pg-management-system/frontend`
- **Framework preset:** Vite (auto-detected)
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Install command:** `npm install`

### Environment variables (Vercel → Settings → Environment Variables)

| Key | Value | Scope |
|-----|-------|-------|
| `VITE_API_URL` | `https://staylorabackend.va7.dev/api/` | Production, Preview, Development |
| `VITE_RAZORPAY_KEY_ID` | *(same value as `RAZORPAY_KEY_ID`)* | Production, Preview, Development |

> ⚠️ `VITE_*` values are **baked into the bundle at build time**. Change it → you must **redeploy**. The trailing `/api/` is appended automatically by `src/services/api.js` if you forget it.
>
> The Razorpay **key id only** goes here: it is public by design (the browser needs it to open the checkout modal). The **key secret must never be added to Vercel**, it lives only on Render.

### Custom domain
1. Vercel → **Settings → Domains** → add `stayoraapp.va7.dev`.
2. At your DNS provider create: `stayoraapp.va7.dev` → **CNAME** → `cname.vercel-dns.com`.

---

## 3) Landing page → Flask service (2nd, separate project)

The landing site is **not static anymore**: `pgpulse-landing/app.py` is a Flask app that owns every
route (`/`, `/contact`, `/support`, `/terms`, `/privacy`, trailing-slash redirects and the 404
page). It must run as a service, not be uploaded as a folder.

- **Root directory:** `pgpulse-landing`
- **Build command:** `pip install -r requirements.txt gunicorn`
- **Start command:** `gunicorn --chdir pgpulse-landing 'app:app' --bind 0.0.0.0:$PORT`
### Environment variables (landing service)

Every URL and mailbox on the pages comes from the environment — `index.html`, `robots.txt` and
`sitemap.xml` are rendered through Jinja, so a domain change is a config change, not a file edit.

| Key | Value | Drives |
|-----|-------|--------|
| `SITE_URL` | `https://stayora.va7.dev` | canonical/og URLs, `robots.txt`, `sitemap.xml` |
| `APP_URL` | `https://stayoraapp.va7.dev` | every "Sign in" / "Get Started" link |
| `CONTACT_EMAIL` | `hello@stayora.va7.dev` | `/contact`, `/terms` |
| `SUPPORT_EMAIL` | `support@stayora.va7.dev` | `/support`, `/privacy`, 404 page |
| `SITE_NAME` | `Stayora` | titles, footer, `/healthz` |
| `PORT` · `HOST` · `FLASK_DEBUG` · `LOG_LEVEL` | `5000` · `0.0.0.0` · `0` · `INFO` | dev server + logging |

Each key has a working default (see `pgpulse-landing/.env.example`), so an unset variable still
renders a correct site. For local work: `cp .env.example .env` — `python app.py` reads it.

Any Python host works (Render, Railway, Fly, a VPS behind nginx). Then
**Settings → Domains** → add `stayora.va7.dev`.

> Deploying it as a static folder (Vercel "Other" preset) no longer works: you would lose routing,
> canonical redirects and the 404 page, and `index.html` would ship with unresolved `{{ ... }}` links.

**Verify right after deploy:**
- `https://stayora.va7.dev/contact` → 200 (not 404)
- `https://stayora.va7.dev/anything-missing` → the branded 404 page, status 404
- `https://stayora.va7.dev/robots.txt` → must contain `Sitemap: https://stayora.va7.dev/sitemap.xml`
- `https://stayora.va7.dev/sitemap.xml` → lists `/`, `/contact`, `/support`, `/terms`, `/privacy`
- `https://stayora.va7.dev/assets/stayora-logo.png` → loads (this is the `og:image`)
- `https://stayora.va7.dev/healthz` → `{"status":"ok"}`

---

## 4) DNS summary (all three subdomains)

| Record | Type | Value |
|--------|------|-------|
| `stayora` | CNAME | `<your-landing-service>.onrender.com` (was `cname.vercel-dns.com` while the landing was static on Vercel) |
| `app` | CNAME | `cname.vercel-dns.com` |
| `backend` | CNAME | `<your-service>.onrender.com` |

Three CNAME records in your `va7.dev` zone: one per subdomain.

---

## 5) Gotchas to know

- **CORS before the custom domain:** until `stayoraapp.va7.dev` is live, also add your Vercel URL (e.g. `https://<project>.vercel.app`) to `CORS_ALLOWED_ORIGINS` and redeploy, otherwise the browser blocks API calls.
- **Render free tier sleeps**: first request after idle takes ~30s to wake.
- **Media is NOT on Supabase: it's local disk.** `residents/models.py` uses `ImageField(upload_to='resident_faces/')` with Django's default `FileSystemStorage`, and `MEDIA_ROOT` defaults to `BASE_DIR / 'media'`. There's no Supabase Storage SDK in `requirements.txt`. So on Render (ephemeral disk) **every resident face photo is wiped on every redeploy.** Two fixes: pick one:
  1. **Render Persistent Disk**: no code change. Mount it (e.g. at `/opt/render/project/src/pg-management-system/backend/media`) and set `MEDIA_ROOT` to that path. Cheapest.
  2. **Supabase Storage**: you're already on Supabase, so add a storage bucket + a small custom storage backend. Survives any host, and keeps media next to the DB.
- **Face-recognition models** (`insightface` buffalo_l) download on first use: they are not in the repo. First face scan on a fresh instance will be slow.
- **Never commit `.env`**: Render/Vercel dashboards are the source of truth for secrets.
