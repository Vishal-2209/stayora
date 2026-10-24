# Deploy — Stayora (Render backend + Vercel frontend)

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
> `--workers 1` on purpose — insightface/onnxruntime load face models into RAM per worker, so 2+ workers on a small instance will OOM.

### Environment variables (Render → Environment tab)

| Key | Value | Notes |
|-----|-------|-------|
| `DJANGO_SECRET_KEY` | *(generate one)* | **Secret.** Generate: `python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"` |
| `DJANGO_DEBUG` | `0` | Keep `0` in production. Only `1` for local debugging. |
| `DJANGO_ALLOWED_HOSTS` | `backend.stayora.va7.dev,<your-service>.onrender.com` | Add Render's own `*.onrender.com` host too, else the default URL 400s. |
| `CORS_ALLOWED_ORIGINS` | `https://app.stayora.va7.dev,https://stayora.va7.dev` | App is the one that actually calls the API; landing is included only so it's ready if you ever add API calls there. |
| `CSRF_TRUSTED_ORIGINS` | `https://backend.stayora.va7.dev` | Needed for Django admin + any form POST over HTTPS. |
| `DATABASE_URL` | *(auto-injected by Render)* | Appears once you attach a Render Postgres instance. |
| `REDIS_URL` | *(optional — Render Redis)* | Leave blank → Django falls back to LocMem cache (fine for a single instance). |
| `DJANGO_LOG_LEVEL` | `INFO` | Optional. |

### Database
1. Render → **New → PostgreSQL** (Free tier works to start).
2. In your web service → **Environment** → attach the DB. Render injects `DATABASE_URL` automatically.
3. Redeploy. Migrations run via the start command.

### Optional — create the admin user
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

> ⚠️ `VITE_*` values are **baked into the bundle at build time**. Change it → you must **redeploy**. The trailing `/api/` is appended automatically by `src/services/api.js` if you forget it.

### Custom domain
1. Vercel → **Settings → Domains** → add `app.stayora.va7.dev`.
2. At your DNS provider create: `app.stayora.va7.dev` → **CNAME** → `cname.vercel-dns.com`.

---

## 3) Landing page → Vercel (2nd, separate project)

- **Root directory:** `pgpulse-landing`
- **Framework preset:** Other (plain static HTML — no build step)
- **Build command:** *(leave empty)*
- **Output directory:** `.` (serve the folder itself)
- **Install command:** *(leave empty)*

Then **Settings → Domains** → add `stayora.va7.dev`.

> No environment variables needed here — every URL on the landing page is already hardcoded to `https://stayora.va7.dev/` and `https://app.stayora.va7.dev/`. The source is its own repo: `Vishal-2209/stayora-landing`. Import that repo into Vercel, set root dir to the repo root, and it's live.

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

Three CNAME records in your `va7.dev` zone — one per subdomain.

---

## 5) Gotchas to know

- **CORS before the custom domain:** until `app.stayora.va7.dev` is live, also add your Vercel URL (e.g. `https://<project>.vercel.app`) to `CORS_ALLOWED_ORIGINS` and redeploy, otherwise the browser blocks API calls.
- **Render free tier sleeps** — first request after idle takes ~30s to wake.
- **Media uploads are on ephemeral disk.** `MEDIA_ROOT` is a local folder, so resident **face photos** and any uploads are **wiped on every Render redeploy**. For production you'll want S3/Cloudinary (or a persistent disk). Not wired up yet.
- **Face-recognition models** (`insightface` buffalo_l) download on first use — they are not in the repo. First face scan on a fresh instance will be slow.
- **Never commit `.env`** — Render/Vercel dashboards are the source of truth for secrets.
