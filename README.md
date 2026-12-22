# CV Pipeline — v1.1.0

Internship application automation as a **web app**: FastAPI backend + React frontend in a single Docker image.

Search jobs (SerpAPI/Google Jobs) → fetch postings (Playwright) → research companies (SerpAPI + optional LinkedIn cookie session) → tailor a **one-page CV + cover letter** (OpenCode against your reference log, with built-in fallback) → generate PDF via Typst → apply by email (Quick Apply: message + CV upload) → everything tracked in an Excel tracker with a live dashboard.

## Quick start (Docker)

```bash
cp .env.example .env            # fill SERPAPI_KEY (+ SMTP_* for email)
mkdir -p data/reference         # put your PROJECT_REFERENCE_LOG.md here
docker compose up --build
# open http://localhost:8000
```

Data persists in `./data/` (`tracker.xlsx`, `output/` PDFs + uploads, `jobs/`, `reference/`). The image is published as `cv-pipeline:1.1.0` with a healthcheck on `/api/health` → `{"status":"ok","version":"1.1.0"}`.

### Local development (Windows)

```powershell
# single-process web mode (builds frontend, serves on :8000)
powershell -ExecutionPolicy Bypass -File .\start.ps1
# dev mode (Vite :5173 with hot reload + API :8000)
powershell -ExecutionPolicy Bypass -File .\start-dev.ps1
```

## Configuration (.env)

| Variable | Where to get it | Needed for |
|---|---|---|
| `SERPAPI_KEY` | serpapi.com → Dashboard → API key | Job search + company research |
| `LI_COOKIE` | linkedin.com logged in → F12 → Application → Cookies → `li_at` value | Real LinkedIn people search (optional) |
| `SMTP_HOST/PORT/USER/PASS` | Gmail: 2-Step Verification ON → App Passwords → create one (16-char code) | Quick Apply email sending |
| `FROM_EMAIL/FROM_NAME` | Your sending address / display name | Email identity |
| `REFERENCE_LOG_PATH` | Path to your `PROJECT_REFERENCE_LOG.md` (canonical knowledge base; Master CV Baseline section is always checked first) | CV tailoring |
| `OPEN_CODE_PATH` | `opencode` on PATH (optional; fallback tailoring works without it) | AI tailoring |
| `OUTPUT_DIR/JOBS_DIR/TRACKER_FILE` | Local paths; Docker compose overrides to `/data/*` | PDFs, workspaces, tracker |
| `DEFAULT_LANGUAGE`, `MAX_WEEKLY_APPS` | `en`/`fr`; `0` = unlimited | Behaviour |

Never commit `.env` (see `.gitignore`).

## Features

- **Search Jobs** — Google Jobs via SerpAPI with location handling (French queries default to France; "Remote" accepted), one-click into research
- **Add Job** — paste a posting URL → fetched (LinkedIn/Indeed via Playwright, generic extractor with main-content parsing for everything else; doubled paste URLs are de-duplicated; failures fall back to honest manual entry, never fabricated data)
- **Quick Apply** — paste a whole posting/email into one box and fields auto-fill (email, company, role, location, URL, subject, message template); upload CV (+ cover letter) → emailed via SMTP + automatically added to tracker
- **Research** — company info/news, projects and tech stack from multiple SerpAPI web searches; contacts from your LinkedIn cookie session (Playwright) with SerpAPI fallback; summary synthesis
- **CV Preview** — tailored one-page PDF (9pt, navy headings, tight margins — Typst) + company-correct cover letter, downloadable
- **Tracker + Dashboard** — real Excel-backed applications, live stats, status editing, CSV export
- **Notifications** — in-app toasts, browser notifications, and Windows toasts from the backend (Windows local dev)

## Architecture

```
app/
├── python/            # FastAPI server + modules (fetcher, researcher, tailor, generator, tracker, mailer, config)
├── src/frontend/      # React + TypeScript + Vite (Dashboard, Search, Add Job, Research, CV Preview, Tracker, Quick Apply, Settings)
├── templates/         # Typst CV / cover-letter templates
├── reference/         # (local) PROJECT_REFERENCE_LOG.md lives in your data dir, not in git
├── Dockerfile         # multi-stage: node build -> python:3.13-slim + Typst + Playwright Chromium
├── docker-compose.yml
└── start.ps1 / start-dev.ps1   # local Windows runners
```

The former Tauri desktop shell (`src-tauri/`) is legacy and intentionally excluded from v1 (git-ignored).

## Publishing

```bash
git init -b main
git add -A && git commit -m "v1.1.0"
# create an empty repo on GitHub, then:
git remote add origin <your-repo-url>
git push -u origin main
git tag v1.1.0 && git push origin v1.1.0
```

## Notes

- In Docker, tailoring uses the built-in fallback unless OpenCode is installed/configured in the container (or mounted); local Windows dev uses your installed OpenCode by default.
- Browser automation uses Microsoft Edge where available (Windows) and bundled Chromium elsewhere (Docker/Linux).
- Research richness depends on your SerpAPI plan credits; LinkedIn contact search needs a valid `li_at` cookie (expires after a few weeks).
