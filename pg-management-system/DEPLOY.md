# Deploy: Stayora (Render backend + Vercel frontend)

Domains:

| Piece | Domain | Host |
|-------|--------|------|
| Landing page | `stayora.va7.dev` | **Vercel** |
| App (React SPA) | `app.stayora.va7.dev` | **Vercel** |
| Backend (Django) | `backend.stayora.va7.dev` | **Render** |

Two separate Vercel projects (different root directories), one Render service.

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
| `DJANGO_ALLOWED_HOSTS` | `backend.stayora.va7.dev,<your-service>.onrender.com` | Add Render's own `*.onrender.com` host too, else the default URL 400s. |
| `CORS_ALLOWED_ORIGINS` | `https://app.stayora.va7.dev,https://stayora.va7.dev` | App is the one that actually calls the API; landing is included only so it's ready if you ever add API calls there. |
| `CSRF_TRUSTED_ORIGINS` | `https://backend.stayora.va7.dev` | Needed for Django admin + any form POST over HTTPS. |
| `DATABASE_URL` | *(paste from `backend/.env`)* | **Your DB is already on Supabase**: `aws-1-ap-south-1.pooler.supabase.com:6543`. Do **not** create a Render Postgres. |
| `RAZORPAY_KEY_ID` | *(paste from `backend/.env`)* | **Required**: billing 500s without it. Use the **test** key until payments are verified, then swap for the live key. |
| `RAZORPAY_KEY_SECRET` | *(paste from `backend/.env`)* | **Secret.** Used only server-side to create orders and verify signatures. Never exposed to the browser. |
| `RAZORPAY_CURRENCY` | `INR` | Optional: already the default. |
| `SMS_API_KEY` | *(paste from `backend/.env`)* | Only needed if/when phone-OTP signup is enabled. Harmless to leave unset today. |
| `REDIS_URL` | *(optional: Upstash / Render Redis)* | Leave blank → Django falls back to LocMem cache (fine for a single instance). |
| `DJANGO_LOG_LEVEL` | `INFO` | Optional. |
| `DJANGO_SECURE_SSL_REDIRECT` | `1` | Default `1`. Set `0` only if you ever need plain-HTTP access. |
| `DJANGO_SECURE_HSTS_SECONDS` | `31536000` | 1 year. Lower it (e.g. `0`) if you are not certain every asset serves over HTTPS yet. |
| `MEDIA_ROOT` | `/opt/render/project/src/pg-management-system/backend/media` | **Only if** you attach a Render Persistent Disk mounted at that path. Otherwise leave unset (defaults to a local folder) and accept that face photos reset on redeploy. |

> `FRONTEND_URL` exists in local `.env` but is **not read anywhere in the code**: no need to set it on Render.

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
| `VITE_API_URL` | `https://backend.stayora.va7.dev/api/` | Production, Preview, Development |
| `VITE_RAZORPAY_KEY_ID` | *(same value as `RAZORPAY_KEY_ID`)* | Production, Preview, Development |

> ⚠️ `VITE_*` values are **baked into the bundle at build time**. Change it → you must **redeploy**. The trailing `/api/` is appended automatically by `src/services/api.js` if you forget it.
>
> The Razorpay **key id only** goes here: it is public by design (the browser needs it to open the checkout modal). The **key secret must never be added to Vercel**, it lives only on Render.

### Custom domain
1. Vercel → **Settings → Domains** → add `app.stayora.va7.dev`.
2. At your DNS provider create: `app.stayora.va7.dev` → **CNAME** → `cname.vercel-dns.com`.

---

## 3) Landing page → Vercel (2nd, separate project)

- **Root directory:** `pgpulse-landing`
- **Framework preset:** Other (plain static HTML: no build step)
- **Build command:** *(leave empty)*
- **Output directory:** `.` (serve the folder itself)
- **Install command:** *(leave empty)*

Then **Settings → Domains** → add `stayora.va7.dev`.

> No environment variables needed here: every URL on the landing page is already hardcoded to `https://stayora.va7.dev/` and `https://app.stayora.va7.dev/`. The source is its own repo: `Vishal-2209/stayora-landing`. Import that repo into Vercel, set root dir to the repo root, and it's live.

**Verify right after deploy:**
- `https://stayora.va7.dev/robots.txt` → must contain `Sitemap: https://stayora.va7.dev/sitemap.xml`
- `https://stayora.va7.dev/sitemap.xml` → lists the homepage
- `https://stayora.va7.dev/assets/stayora-logo.png` → loads (this is the `og:image`)

---

## 4) DNS summary (all three subdomains)

| Record | Type | Value |
|--------|------|-------|
| `stayora` | CNAME | `cname.vercel-dns.com` |
| `app` | CNAME | `cname.vercel-dns.com` |
| `backend` | CNAME | `<your-service>.onrender.com` |

Three CNAME records in your `va7.dev` zone: one per subdomain.

---

## 5) Gotchas to know

- **CORS before the custom domain:** until `app.stayora.va7.dev` is live, also add your Vercel URL (e.g. `https://<project>.vercel.app`) to `CORS_ALLOWED_ORIGINS` and redeploy, otherwise the browser blocks API calls.
- **Render free tier sleeps**: first request after idle takes ~30s to wake.
- **Media is NOT on Supabase: it's local disk.** `residents/models.py` uses `ImageField(upload_to='resident_faces/')` with Django's default `FileSystemStorage`, and `MEDIA_ROOT` defaults to `BASE_DIR / 'media'`. There's no Supabase Storage SDK in `requirements.txt`. So on Render (ephemeral disk) **every resident face photo is wiped on every redeploy.** Two fixes: pick one:
  1. **Render Persistent Disk**: no code change. Mount it (e.g. at `/opt/render/project/src/pg-management-system/backend/media`) and set `MEDIA_ROOT` to that path. Cheapest.
  2. **Supabase Storage**: you're already on Supabase, so add a storage bucket + a small custom storage backend. Survives any host, and keeps media next to the DB.
- **Face-recognition models** (`insightface` buffalo_l) download on first use: they are not in the repo. First face scan on a fresh instance will be slow.
- **Never commit `.env`**: Render/Vercel dashboards are the source of truth for secrets.
