# CV Pipeline — v1.2.0

**Internship/job application automation as a single web app** — FastAPI backend + React
frontend, served from one process locally and from one Docker image in production.

```
Search jobs ─► Fetch posting ─► Research company (optional / skippable)
     ─► Tailor one-page CV + cover letter ─► Generate PDF
     ─► Apply by email (Quick Apply) ─► Track everything in Excel
```

Everything is real and wired end-to-end: job search via SerpAPI, posting fetch via
Playwright, company research via SerpAPI (+ optional LinkedIn session), AI tailoring
against a personal reference log via OpenCode (with a built-in fallback), one-page
Typst PDFs, LaTeX→PDF via Tectonic, SMTP email with CC support, and an Excel tracker
with a live dashboard.

---

## Table of contents

- [Features](#features)
- [Quick start — Docker (recommended)](#quick-start--docker-recommended)
- [Quick start — local Windows dev](#quick-start--local-windows-dev)
- [Configuration](#configuration)
- [End-to-end workflow](#end-to-end-workflow)
- [Data, persistence & volumes](#data-persistence--volumes)
- [API reference](#api-reference)
- [Project structure](#project-structure)
- [Development](#development)
- [Publishing the Docker image (GHCR)](#publishing-the-docker-image-ghcr)
- [Publishing this repo to GitHub](#publishing-this-repo-to-github)
- [Troubleshooting](#troubleshooting)
- [Privacy & security](#privacy--security)
- [Version history](#version-history)

---

## Features

### Job discovery
- **Search Jobs** — Google Jobs via SerpAPI (location-aware: French queries default to
  France, `Remote` is accepted), one click into the pipeline.
- **Add Job** — paste a posting URL (LinkedIn, Indeed, company pages…) and it is fetched
  with Playwright; a generic extractor pulls title/company/location/main content from
  any site. Doubled paste URLs are de-duplicated. If a site blocks scraping, the app
  says so honestly and switches to **manual entry** — data is never fabricated.
- **Paste-to-fill** — paste a whole posting or email and fields auto-fill (title,
  company, location, URL, description, requirements). Works in English **and French**
  (`À :`, `CC :`, `Objet :`, `Bonjour …`, *stage/alternance*).

### Company research (optional)
- Company overview, news, projects and tech stack from multiple SerpAPI web searches.
- Contacts via your LinkedIn `li_at` cookie session (Playwright, degree-aware),
  supplemented by SerpAPI when LinkedIn yields too little.
- **Ask AI** tab — ask first-person questions about your fit for the role; answered by
  OpenCode from your profile, with a template fallback.
- Research is **click-to-run, never forced**: skip it with the *Skip research* button
  or the remembered checkbox on Add Job and go straight to the CV page.

### CV generation
- Tailoring runs through **OpenCode** (`opencode run`) against your
  `PROJECT_REFERENCE_LOG.md` (tagged posts, projects, courses, and a *Master CV
  Baseline* section that is always checked first), with a deterministic built-in
  fallback when the CLI is unavailable.
- Output: structured CV (identity block always guaranteed) rendered as a **one-page
  PDF** — Typst, 9 pt A4, navy headings, tight margins — plus a company-correct cover
  letter (never template/Google placeholder text).
- No demo/mock data is ever presented as your CV: failures show an honest error state
  with retry.

### Quick Apply (email applications)
- Paste a posting/email → recipient email, CC, name, company, role, location, URL,
  subject (incl. `Objet :` headers) and even the **message body** are extracted.
  A **red dot** on a field label means *not extracted — fill it in*.
- Addressing fields refresh on every paste; stale auto-filled email/CC values are
  cleared instead of silently reused (your manual edits are preserved).
- **Find email** — looks up a person's email on the web (SerpAPI) and lists candidates.
- Only **email + message + CV** are required (company/role optional, subject derived).
- Sends via your SMTP with **CC support**, attachments, and automatically saves the
  application to the tracker (`Applied` on success, `Draft` on failure).

### LaTeX → PDF
- Paste any `.tex` document → compiled with **Tectonic** → preview + download.
  Ships with a template matching the CV style (9 pt `extarticle`, navy, custom
  entry macro). Errors show the compiler log.

### Tracking & dashboard
- Every application lands in `tracker.xlsx` (statuses, contacts, source, notes).
- Live dashboard stats (totals, by status/source, this week/month, weekly goal),
  status editing, CSV export.

### Notifications
- In-app toasts, browser notifications, and Windows toast notifications from the
  backend (local Windows runs).

---

## Quick start — Docker (recommended)

Requirements: Docker Desktop (or Docker Engine + Compose v2).

```bash
cp .env.example .env                 # fill SERPAPI_KEY (+ SMTP_* for email)
mkdir -p data/reference              # put your PROJECT_REFERENCE_LOG.md here
docker compose up --build
# open http://localhost:8000
```

Plain `docker run` equivalent:

```bash
docker build -t cv-pipeline:1.2.0 .
docker run -d --name cv-pipeline -p 8000:8000 \
  --env-file .env \
  -e HOST=0.0.0.0 \
  -v "$PWD/data:/data" \
  cv-pipeline:1.2.0
```

The image (`python:3.13-slim` runtime) bundles Typst 0.15.1, Tectonic 0.17.0 and
Playwright Chromium, runs as a non-root user, exposes port **8000**, and has a
healthcheck on `GET /api/health` → `{"status":"ok","version":"1.2.0"}`.

## Quick start — local Windows dev

Requirements: Python 3.13, Node 20+, and on `PATH`: `typst`, `tectonic`,
`opencode` (optional — fallback tailoring works without it). Playwright uses the
installed Microsoft Edge when available.

```powershell
# single-process web mode: builds the frontend, serves API + UI on :8000
powershell -ExecutionPolicy Bypass -File .\start.ps1

# dev mode: Vite on :5173 (hot reload, proxies /api) + backend on :8000
powershell -ExecutionPolicy Bypass -File .\start-dev.ps1
```

Manual equivalent:

```powershell
cd src\frontend; npm ci; npm run build; cd ..\..
$env:PYTHONIOENCODING = "utf-8"
python -u python\server.py   # http://127.0.0.1:8000
```

---

## Configuration

Copy `.env.example` to `.env` and fill what you need. **Never commit the real `.env`.**

| Variable | Get it from | Needed for |
|---|---|---|
| `SERPAPI_KEY` | serpapi.com → Dashboard → API Key | Job search + company research + email finder |
| `LI_COOKIE` | LinkedIn (logged in) → F12 → Application → Cookies → `li_at` | Real LinkedIn people search (optional; expires after a few weeks) |
| `SMTP_HOST` / `SMTP_PORT` | default `smtp.gmail.com:587` | Email sending |
| `SMTP_USER` / `SMTP_PASS` | Gmail App Password (2-Step Verification ON → App passwords → 16-char code, pasted without spaces) | Quick Apply sending |
| `FROM_EMAIL` / `FROM_NAME` | your sending address / display name | Email identity |
| `REFERENCE_LOG_PATH` | path to your `PROJECT_REFERENCE_LOG.md` | CV tailoring knowledge base |
| `OPEN_CODE_PATH` | `opencode` on PATH (optional in Docker) | AI tailoring |
| `OUTPUT_DIR` / `JOBS_DIR` / `TRACKER_FILE` | local paths; Compose overrides to `/data/*` | PDFs, uploads, tracker |
| `DEFAULT_LANGUAGE` | `en` / `fr` | Tailoring language default |
| `MAX_WEEKLY_APPS` | `0` = unlimited | Dashboard weekly goal |

Settings-page **Test** buttons verify SerpAPI, SMTP, OpenCode and the reference log.

---

## End-to-end workflow

1. **Find** — Search Jobs (SerpAPI) or paste a posting URL / posting text in Add Job.
   Fetch failures degrade to manual entry with whatever could be extracted.
2. **Save** — the application is written to the tracker as `Draft` and the job is kept
   in session storage for the next pages. Tick **Skip company research** to jump
   straight to step 4 (remembered across sessions).
3. **Research (optional)** — click *Research company & LinkedIn contacts* for company
   intel + people, or *Skip research — Generate CV* to continue immediately.
   The **Ask AI** tab answers fit questions for the role either way.
4. **Tailor** — OpenCode rewrites your CV for this job from the reference log
   (fallback builder if the CLI is missing). Review, edit, regenerate the cover
   letter, and **Generate PDF** (one page, Typst).
5. **Apply** — Quick Apply: paste the posting/email (auto-fill incl. CC + body,
   red dots show what's missing), attach CV (+ cover letter), send. The tracker
   records it as `Applied`/`Draft` with CC recipients in the notes.
6. **Track** — dashboard + tracker show live counts; update statuses as replies come
   in; export CSV anytime.

Side tools: **LaTeX → PDF** page for `.tex` documents; **Settings** for all
credentials/config with connection tests.

---

## Data, persistence & volumes

All mutable state lives under one directory (`./data` in Docker, configurable locally):

```
data/
├── tracker.xlsx                 # application tracker (source of truth)
├── reference/
│   └── PROJECT_REFERENCE_LOG.md # your knowledge base (never in git)
├── output/                      # generated CV/cover-letter PDFs + LaTeX PDFs
│   └── uploads/                 # Quick Apply uploads, per application
└── jobs/                        # per-job working files
```

Mount/backup this folder and the app is fully portable. In Docker, Compose maps
`./data:/data` and overrides path env vars accordingly.

---

## API reference

Base URL: `http://localhost:8000` (all JSON unless noted).

| Method & path | Purpose |
|---|---|
| `GET /api/health` | `{"status":"ok","version":"1.2.0"}` |
| `GET` / `POST /api/config` | read / update settings (persisted to `.env`) |
| `POST /api/search_jobs` | Google Jobs search via SerpAPI |
| `POST /api/fetch_job` | fetch + parse a posting URL (Playwright / HTTP) |
| `POST /api/save_application` | add/update a tracker row |
| `POST /api/update_application_status` | change tracker status |
| `GET /api/tracker` | all applications + stats |
| `POST /api/export_tracker_csv` | download tracker as CSV |
| `POST /api/research_company` | SerpAPI + LinkedIn company/people research |
| `POST /api/tailor_cv` | OpenCode tailoring (+ fallback), cover letter guarantee |
| `POST /api/ask_opencode` | first-person Q&A for the Research → Ask AI tab |
| `POST /api/generate_pdf` | tailored CV → one-page Typst PDF |
| `POST /api/generate_cover_letter` | cover letter PDF from tailored text |
| `POST /api/compile_latex` | `.tex` source → PDF (Tectonic) |
| `GET /api/files/{filename}` | download a generated PDF from `output/` |
| `POST /api/send_email` | generic SMTP send (`{to, cc, subject, body, attachments}`) |
| `POST /api/quick_apply` | multipart: message + CV upload → email + tracker |
| `POST /api/find_email` | web lookup for a person's email address |
| `POST /api/test_serpapi` · `/test_smtp` · `/test_opencode` · `/test_reference_log` | Settings connection tests |
| `POST /api/notify` | browser + Windows toast notification |

Payloads are wrapped as `{"request": {...}}` for the JSON POST endpoints
(`tailor_cv`, `ask_opencode`, `fetch_job`, `research_company`, `send_email`, …).

---

## Project structure

```
app/
├── python/
│   ├── server.py        # FastAPI app: all routes, uploads, LaTeX compile, toasts
│   ├── fetcher.py       # posting fetch (Playwright + HTTP extraction)
│   ├── researcher.py    # SerpAPI research + LinkedIn contacts
│   ├── tailor.py        # OpenCode tailoring, fallback builder, Q&A, cover letters
│   ├── generator.py     # one-page Typst CV/cover-letter rendering
│   ├── tracker.py       # Excel tracker (openpyxl data_only reads)
│   ├── mailer.py        # SMTP sender (async, CC-aware)
│   ├── config.py        # settings + .env handling
│   └── requirements.txt
├── src/frontend/        # React + TypeScript + Vite
│   └── src/pages/       # Dashboard, JobSearch, JobInput, ResearchView,
│                        # CVPreview, Tracker, QuickApply, LatexPdf, Settings
├── templates/           # Typst templates
├── Dockerfile           # multi-stage: node build → python:3.13-slim + Typst + Tectonic + Chromium
├── docker-compose.yml
├── .env.example         # configuration template (copy to .env)
├── start.ps1            # Windows single-process runner
├── start-dev.ps1        # Windows dev runner (Vite + API)
└── VERSION
```

The former Tauri desktop shell (`src-tauri/`) is legacy and git-ignored; the web
app (v1+) is the supported product.

---

## Development

```powershell
# frontend (hot reload against backend on :8000 via Vite proxy)
cd src\frontend; npm ci; npm run dev        # http://localhost:5173

# production frontend build (served by FastAPI from src/dist)
npm run build

# backend only
$env:PYTHONIOENCODING = "utf-8"
python -u python\server.py                  # http://127.0.0.1:8000
```

Docker image rebuild + smoke test:

```bash
docker build -t cv-pipeline:1.2.0 .
docker run -d --name cvp-smoke -p 18000:8000 --env-file .env \
  -e HOST=0.0.0.0 -v "$PWD/data:/data" cv-pipeline:1.2.0
curl http://127.0.0.1:18000/api/health     # {"status":"ok","version":"1.2.0"}
docker rm -f cvp-smoke
```

---

## Publishing the Docker image (GHCR)

```bash
docker build -t ghcr.io/<your-github-user>/cv-pipeline:1.2.0 .
echo $CR_PAT | docker login ghcr.io -u <your-github-user> --password-stdin
docker push ghcr.io/<your-github-user>/cv-pipeline:1.2.0
```

Anyone can then run it with `docker pull ghcr.io/…` (or point Compose's `image:` at it).

## Publishing this repo to GitHub

```bash
# 1) create an EMPTY repo on github.com (no README/.gitignore — this repo has both)
# 2) from this directory:
git remote add origin https://github.com/<your-github-user>/cv-pipeline.git
git push -u origin main
git push origin v1.2.0
```

`.gitignore` already excludes `.env`, `data/`, `tracker.xlsx`, generated PDFs and
the personal reference log — verify with `git ls-files` before pushing anywhere new.

---

## Troubleshooting

- **First LaTeX compile is slow (~1–3 min)** — Tectonic downloads its package bundle
  on first use, then compiles in seconds. The cache lives in the container/user home;
  a fresh container re-downloads once.
- **LinkedIn contacts empty** — the `li_at` cookie expired (normal after a few weeks).
  Re-copy it in Settings; SerpAPI supplementation still returns web contacts meanwhile.
- **Email send fails** — use a Gmail **App Password** (not your account password),
  2-Step Verification must be ON. The Settings → Test SMTP button shows the raw error.
- **Fetch failed / wrong fields** — some sites block bots. The app falls back to manual
  entry and says so; paste the posting text instead and auto-fill does the rest.
- **Research says "no company"** — add the company in Add Job (or skip research).
- **Docker build dies / disk full (Windows)** — Docker's `docker_data.vhdx` only grows.
  Stop Docker Desktop, then in an **admin** PowerShell:
  `diskpart` → `select vdisk file="C:\Users\HP\AppData\Local\Docker\wsl\disk\docker_data.vhdx"`
  → `compact vdisk` → `exit`. This reclaims trapped free space (images survive).
  Inside Docker, `docker builder prune` reclaims build cache safely.
- **Tailoring seems generic** — make sure `REFERENCE_LOG_PATH` points at your real log
  (with the Master CV Baseline section) and that OpenCode is installed locally;
  in Docker the fallback builder is used unless you mount/provide the CLI.

---

## Privacy & security

Never commit: `.env` (API key, SMTP credentials, LinkedIn cookie), `data/`
(tracker, generated PDFs, uploads), or your `PROJECT_REFERENCE_LOG.md`.
All three are covered by `.gitignore` — double-check with `git status` / `git ls-files`
before any push, and rotate any credential that was ever pasted into a chat/ticket.

## Version history

- **1.2.0** — Quick Apply CC + email-finder additions; EN/FR paste parsing with
  red-dot missing-field indicators and stale-value clearing; email-body extraction;
  optional/skippable company research (remembered setting); honest CV page
  (no mock data, guaranteed `personal_info`); LaTeX→PDF page hardening.
- **1.1.0** — LaTeX→PDF page; relaxed Quick Apply (optional company/role, recipient
  name); Tectonic baked into the Docker image.
- **1.0.0** — Web app (FastAPI + React) replacing the Tauri shell; SerpAPI search &
  research; Playwright fetch; OpenCode tailoring; Typst PDFs; Excel tracker; Docker packaging.

*Personal project. Add a `LICENSE` file before redistributing.*
