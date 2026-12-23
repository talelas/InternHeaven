"""CV Pipeline web server (FastAPI).

Wraps the existing Python modules (fetcher, researcher, tailor, generator,
tracker, mailer, config) behind HTTP endpoints that mirror the former Tauri
commands, so the React frontend can run as a plain web app:

  - Dev:  uvicorn on :8000 (API only) + Vite dev server on :5173 (proxy /api)
  - Prod: uvicorn on :8000 serves the built frontend (dist/) + API

Run:
    python server.py            # http://127.0.0.1:8000
"""

import json
import os
import re
import shutil
import smtplib
import ssl
import subprocess
import threading
from datetime import date, datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
import uuid

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# Typst was installed as a pre-built binary outside PATH.
_local_bin = str(Path.home() / ".local" / "bin")
if _local_bin not in os.environ.get("PATH", ""):
    os.environ["PATH"] = _local_bin + os.pathsep + os.environ.get("PATH", "")

import config as config_module  # noqa: E402
import fetcher  # noqa: E402
import generator  # noqa: E402
import mailer  # noqa: E402
import researcher  # noqa: E402
import tailor  # noqa: E402
import tracker  # noqa: E402

APP_DIR = Path(__file__).resolve().parent.parent
DIST_DIR = APP_DIR / "src" / "dist"  # vite.config.ts outDir: ../dist (from frontend/)

# Load .env into os.environ + cache the Config singleton up front, so
# modules reading os.getenv directly (e.g. researcher SERPAPI_KEY) work
# even before the first /api/config call.
try:
    config_module.load_config()
except Exception:
    pass

app = FastAPI(title="CV Pipeline", version="1.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8000",
        "http://localhost:8000",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------- Windows toast
def windows_toast(title: str, body: str) -> None:
    """Fire-and-forget Windows toast (works even with the browser closed)."""
    def _show() -> None:
        try:
            from winotify import Notification

            Notification(
                app_id="CV Pipeline",
                title=title,
                msg=body,
                duration="short",
            ).show()
        except Exception:
            pass  # toasts are best-effort; never fail a request for them

    threading.Thread(target=_show, daemon=True).start()


class NotifyRequest(BaseModel):
    title: str
    body: str = ""


# --------------------------------------------------------------------- config
def _config_dict() -> Dict[str, Any]:
    cfg = config_module.get_config()
    data = cfg.model_dump()
    # Frontend uses the spelling "serapi_key"; backend field is "serpapi_key".
    data["serapi_key"] = data.get("serpapi_key")
    return data


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "version": "1.2.0"}


@app.get("/api/config")
def get_config_endpoint() -> Dict[str, Any]:
    return _config_dict()


class SaveConfigRequest(BaseModel):
    config: Dict[str, Any]


@app.post("/api/config")
def save_config_endpoint(req: SaveConfigRequest) -> Dict[str, Any]:
    data = dict(req.config)
    # Frontend types into "serapi_key" while the loaded config also carries
    # "serpapi_key" (often empty). Prefer the typed value when non-empty,
    # otherwise the save would silently overwrite the key with "" .
    if data.get("serapi_key"):
        data["serpapi_key"] = data["serapi_key"]
    data.pop("serapi_key", None)
    fields = set(config_module.Config.model_fields.keys())
    data = {k: v for k, v in data.items() if k in fields}
    cfg = config_module.Config(**data)
    # save_config() writes .env but does not refresh the cached instance.
    result = config_module.save_config(cfg)
    config_module._config_instance = cfg
    return result


# ------------------------------------------------------------------ job tools
class FetchJobRequest(BaseModel):
    url: str


@app.post("/api/fetch_job")
def fetch_job_endpoint(req: FetchJobRequest) -> Dict[str, Any]:
    result = fetcher.fetch_job(req.url)
    title = result.get("title") or "Job"
    company = result.get("company") or ""
    windows_toast("Job fetched", f"{title}" + (f" at {company}" if company else ""))
    return result


class SaveApplicationRequest(BaseModel):
    record: Dict[str, Any]


@app.post("/api/save_application")
def save_application_endpoint(req: SaveApplicationRequest) -> Dict[str, Any]:
    result = tracker.save_application(req.record)
    company = req.record.get("company", "")
    windows_toast("Application saved", f"Saved application for {company}".strip())
    return result if isinstance(result, dict) else {"success": True, "result": result}


class UpdateStatusRequest(BaseModel):
    id: str
    status: str


@app.post("/api/update_application_status")
def update_status_endpoint(req: UpdateStatusRequest) -> Dict[str, Any]:
    return tracker.update_status(req.id, req.status)


@app.post("/api/export_tracker_csv")
def export_csv_endpoint() -> Dict[str, Any]:
    path = tracker.export_to_csv()
    return {"path": path}


@app.get("/api/tracker")
def get_tracker_endpoint() -> Dict[str, Any]:
    return {"applications": tracker.get_all_applications(), "stats": tracker.get_stats()}


# ------------------------------------------------------------------- research
class ResearchRequest(BaseModel):
    company: str
    job_details_json: str = ""


@app.post("/api/research_company")
def research_endpoint(req: ResearchRequest) -> Dict[str, Any]:
    return researcher.research_company(req.company, req.job_details_json)


# ------------------------------------------------------------------ job search
class SearchJobsRequest(BaseModel):
    q: str
    location: str = ""


def _serpapi_get(params: Dict[str, Any]) -> Dict[str, Any]:
    """GET a SerpAPI search; raises HTTPException with a readable message."""
    import urllib.error
    import urllib.parse
    import urllib.request

    key = config_module.get_config().serpapi_key
    if not key:
        raise HTTPException(status_code=400, detail="SerpAPI key not configured - add it in Settings first")
    url = "https://serpapi.com/search.json?" + urllib.parse.urlencode({**params, "api_key": key, "output": "json"})
    try:
        with urllib.request.urlopen(url, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        msg = ""
        try:
            msg = (json.loads(e.read().decode("utf-8")) or {}).get("error") or ""
        except Exception:
            pass
        raise HTTPException(status_code=502, detail=f"SerpAPI error: {msg}" if msg else f"SerpAPI request failed: HTTP {e.code}")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"SerpAPI request failed: {e}")
    if isinstance(data, dict) and data.get("error"):
        raise HTTPException(status_code=502, detail=f"SerpAPI error: {data['error']}")
    return data


@app.post("/api/search_jobs")
def search_jobs_endpoint(req: SearchJobsRequest) -> Dict[str, Any]:
    q = req.q.strip()
    loc = req.location.strip()
    # SerpAPI rejects non-place locations ("Remote" -> HTTP 400). Treat
    # remote/anywhere-style values as "no location filter" (global results;
    # per-job work_from_home flags still surface in the response).
    remote_like = loc.lower() in {"remote", "anywhere", "online", "worldwide", "distanciel", "télétravail", "teletravail"}
    # French-language queries return nothing without a place filter on
    # Google Jobs (verified: "stage optimisation surveillance spatiale"
    # needs location=France to surface the Aldoria posting).
    is_french_q = bool(re.search(r"\b(stage|stagiaire|alternance|optimisation|ingénieur|développeur|developpeur|conception|recherche|emploi|entreprise)\b", q, re.I)) or any(ord(c) > 127 for c in q)
    effective_loc = loc if loc else ("France" if is_french_q else "")
    params: Dict[str, Any] = {"engine": "google_jobs", "q": q}
    if effective_loc and not remote_like:
        params["location"] = effective_loc
    try:
        data = _serpapi_get(params)
    except HTTPException as e:
        detail = str(e.detail or "")
        if "hasn't returned any results" not in detail:
            raise
        # Zero-result query: retry through likely variants (no location, then
        # the other likely place), else return an empty list (UI empty state).
        data = {"jobs_results": []}
        candidates: List[Dict[str, Any]] = []
        if "location" in params:
            candidates.append({"engine": "google_jobs", "q": q})
        fallback_loc = "France" if is_french_q else "Tunis, Tunisia"
        if params.get("location") != fallback_loc:
            candidates.append({"engine": "google_jobs", "q": q, "location": fallback_loc})
        for cand in candidates:
            try:
                data = _serpapi_get(cand)
                break
            except HTTPException:
                continue
    jobs = []
    for j in data.get("jobs_results") or []:
        apply_link = ""
        for opt in j.get("apply_options") or []:
            if isinstance(opt, dict) and opt.get("link"):
                apply_link = opt["link"]
                break
        ext = j.get("detected_extensions") or {}
        jobs.append({
            "id": j.get("job_id") or "",
            "title": j.get("title") or "",
            "company": j.get("company_name") or "",
            "location": j.get("location") or "",
            "via": j.get("via") or "",
            "description": (j.get("description") or "")[:600],
            "apply_link": apply_link,
            "posted_at": j.get("posted_at") or ext.get("posted_at") or "",
            "schedule": ext.get("schedule_type") or "",
            "work_from_home": bool(ext.get("work_from_home")),
        })
    windows_toast("Job search complete", f"Found {len(jobs)} jobs for \"{req.q}\"")
    return {"jobs": jobs, "total": len(jobs)}


# ------------------------------------------------------------------- tailoring
class TailorRequest(BaseModel):
    request: Dict[str, Any]


@app.post("/api/tailor_cv")
def tailor_endpoint(req: TailorRequest) -> Dict[str, Any]:
    return tailor.tailor_cv(req.request)


class AskRequest(BaseModel):
    request: Dict[str, Any]


@app.post("/api/ask_opencode")
def ask_opencode_endpoint(req: AskRequest) -> Dict[str, Any]:
    return tailor.answer_question(req.request)


# ------------------------------------------------------------------ PDF output
class GeneratePdfRequest(BaseModel):
    cv_data: Any  # frontend sends a JSON string; accept object too
    cover_letter: Optional[str] = None
    output_path: str = ""


@app.post("/api/generate_pdf")
def generate_pdf_endpoint(req: GeneratePdfRequest) -> Dict[str, Any]:
    cv_data = req.cv_data
    if isinstance(cv_data, str):
        try:
            cv_data = json.loads(cv_data)
        except json.JSONDecodeError as e:
            raise HTTPException(status_code=400, detail=f"cv_data is not valid JSON: {e}")

    output_dir = Path(config_module.get_config().output_dir_path)
    output_dir.mkdir(parents=True, exist_ok=True)
    # Only the filename is honored; files always land in the output dir.
    filename = Path(req.output_path).name or "CV.pdf"
    if not filename.lower().endswith(".pdf"):
        filename += ".pdf"
    out_path = output_dir / filename

    path = generator.generate_pdf(cv_data, req.cover_letter, str(out_path))
    windows_toast("PDF ready", filename)
    return {"path": path, "filename": filename, "url": f"/api/files/{filename}"}


class GenerateCoverLetterRequest(BaseModel):
    cover_letter: str
    output_path: str = ""


@app.post("/api/generate_cover_letter")
def generate_cover_letter_endpoint(req: GenerateCoverLetterRequest) -> Dict[str, Any]:
    letter = (req.cover_letter or "").strip()
    if not letter:
        raise HTTPException(status_code=400, detail="Cover letter text is empty")
    output_dir = Path(config_module.get_config().output_dir_path)
    output_dir.mkdir(parents=True, exist_ok=True)
    filename = Path(req.output_path).name or f"Cover_Letter_{date.today().isoformat()}.pdf"
    if not filename.lower().endswith(".pdf"):
        filename += ".pdf"
    out_path = output_dir / filename
    try:
        path = generator.generate_cover_letter_pdf(letter, str(out_path))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Cover letter PDF generation failed: {e}")
    windows_toast("Cover letter PDF ready", filename)
    return {"path": path, "filename": filename, "url": f"/api/files/{filename}"}


class CompileLatexRequest(BaseModel):
    latex: str
    filename: str = ""


@app.post("/api/compile_latex")
def compile_latex_endpoint(req: CompileLatexRequest) -> Dict[str, Any]:
    latex = req.latex or ""
    if not latex.strip():
        raise HTTPException(status_code=400, detail="LaTeX code is empty")
    if len(latex) > 200_000:
        raise HTTPException(status_code=400, detail="LaTeX code is too large (max 200 KB)")

    import tempfile

    exe = shutil.which("tectonic") or shutil.which("pdflatex")
    if not exe:
        raise HTTPException(status_code=502, detail="LaTeX compiler not available (tectonic/pdflatex not found on PATH)")

    output_dir = Path(config_module.get_config().output_dir_path)
    output_dir.mkdir(parents=True, exist_ok=True)
    stem = re.sub(r"[^A-Za-z0-9_-]+", "_", Path(req.filename or "").stem).strip("_") or "Latex"
    filename = f"{stem}_{datetime.now().strftime('%Y%m%d-%H%M%S')}.pdf"

    with tempfile.TemporaryDirectory() as tmp:
        tex_path = Path(tmp) / "main.tex"
        tex_path.write_text(latex, encoding="utf-8")
        is_tectonic = "tectonic" in Path(exe).name.lower()
        try:
            if is_tectonic:
                proc = subprocess.run([exe, "main.tex", "--outdir", tmp], cwd=tmp,
                                      capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
            else:
                proc = subprocess.run([exe, "-interaction=nonstopmode", "-output-directory", tmp, "main.tex"],
                                      cwd=tmp, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
                if proc.returncode == 0:
                    proc = subprocess.run([exe, "-interaction=nonstopmode", "-output-directory", tmp, "main.tex"],
                                          cwd=tmp, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=502, detail="LaTeX compilation timed out after 180s")
        pdf = Path(tmp) / "main.pdf"
        if proc.returncode != 0 or not pdf.exists():
            log = ((proc.stdout or "") + "\n" + (proc.stderr or "")).strip()
            raise HTTPException(status_code=400, detail=f"LaTeX compilation failed:\n{log[-2500:]}")
        dest = output_dir / filename
        shutil.copyfile(pdf, dest)
    windows_toast("LaTeX PDF ready", filename)
    return {"path": str(dest), "filename": filename, "url": f"/api/files/{filename}"}


@app.get("/api/files/{filename}")
def download_file(filename: str) -> FileResponse:
    output_dir = Path(config_module.get_config().output_dir_path)
    file_path = output_dir / Path(filename).name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(str(file_path), media_type="application/pdf", filename=file_path.name)


# ----------------------------------------------------------------------- email
class SendEmailRequest(BaseModel):
    request: Dict[str, Any]


@app.post("/api/send_email")
def send_email_endpoint(req: SendEmailRequest) -> Dict[str, Any]:
    result = mailer.send_email(req.request)
    if result.get("success"):
        windows_toast("Email sent", f"Application email sent to {req.request.get('to', '')}")
    return result


# ------------------------------------------------------------------ quick apply
_MAX_UPLOAD_BYTES = 10 * 1024 * 1024
_ALLOWED_UPLOAD_EXTS = {".pdf", ".doc", ".docx"}


def _safe_upload_name(filename: str, fallback: str) -> str:
    name = Path(filename or "").name.strip() or fallback
    name = re.sub(r"[^A-Za-z0-9._-]+", "-", name).strip("-._") or fallback
    return name


def _validate_and_save_upload(upload: UploadFile, dest_dir: Path, label: str, fallback: str) -> Path:
    ext = Path(upload.filename or "").suffix.lower()
    if ext not in _ALLOWED_UPLOAD_EXTS:
        raise HTTPException(status_code=400, detail=f"{label} must be a PDF, DOC or DOCX file")
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / _safe_upload_name(upload.filename or "", fallback)
    with dest.open("wb") as out:
        shutil.copyfileobj(upload.file, out)
    if dest.stat().st_size > _MAX_UPLOAD_BYTES:
        dest.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"{label} is larger than 10 MB")
    return dest


@app.post("/api/quick_apply")
def quick_apply_endpoint(
    to_email: str = Form(...),
    cc_emails: str = Form(""),
    company: str = Form(""),
    role: str = Form(""),
    recipient_name: str = Form(""),
    message: str = Form(...),
    subject: str = Form(""),
    location: str = Form(""),
    job_url: str = Form(""),
    source: str = Form("Quick Apply"),
    cv: UploadFile = File(...),
    cover_letter: Optional[UploadFile] = File(None),
) -> Dict[str, Any]:
    to_email = to_email.strip()
    company = company.strip()
    role = role.strip()
    message = message.strip()
    subject = subject.strip()
    if not subject:
        if role and company:
            subject = f"Application for {role} - {company}"
        elif role:
            subject = f"Application for {role}"
        elif company:
            subject = f"Application for an internship at {company}"
        else:
            subject = "Application"
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", to_email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address")
    cc_list = [a.strip() for a in re.split(r"[;,]", cc_emails or "") if a.strip()]
    for addr in cc_list:
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", addr):
            raise HTTPException(status_code=400, detail=f"Invalid CC address: {addr}")
    if not message:
        raise HTTPException(status_code=400, detail="Message is required")

    cfg = config_module.get_config()
    # mailer reads SMTP settings from os.environ at send time; sync the live
    # config (Settings saves update the cached Config, not the environment).
    for env_key, value in {
        "SMTP_HOST": cfg.smtp_host,
        "SMTP_PORT": cfg.smtp_port,
        "SMTP_USER": cfg.smtp_user,
        "SMTP_PASS": cfg.smtp_pass,
        "FROM_EMAIL": cfg.from_email,
        "FROM_NAME": cfg.from_name,
    }.items():
        if value not in (None, ""):
            os.environ[env_key] = str(value)

    output_dir = Path(cfg.output_dir_path)
    slug = re.sub(r"[^A-Za-z0-9]+", "-", company).strip("-").lower() or "company"
    upload_dir = output_dir / "uploads" / f"{datetime.now().strftime('%Y%m%d-%H%M%S')}-{slug}"
    cv_path = _validate_and_save_upload(cv, upload_dir, "CV", "CV.pdf")
    cover_path = None
    if cover_letter is not None and (cover_letter.filename or "").strip():
        cover_path = _validate_and_save_upload(cover_letter, upload_dir, "Cover letter", "cover_letter.pdf")

    attachments = [str(cv_path)] + ([str(cover_path)] if cover_path else [])
    email_result = mailer.send_email({
        "to": to_email,
        "cc": cc_list,
        "subject": subject,
        "body": message,
        "attachments": attachments,
    })
    email_ok = bool(email_result.get("success"))
    today = date.today().isoformat()
    app_id = str(uuid.uuid4())
    notes = f"Quick Apply email to {to_email}. Subject: {subject}"
    if cc_list:
        notes += f" CC: {', '.join(cc_list)}"
    if not email_ok:
        notes += f" | Email FAILED: {str(email_result.get('error', ''))[:200]}"
    tracker.save_application({
        "id": app_id,
        "date_applied": today,
        "company": company,
        "role": role,
        "location": location.strip(),
        "url": job_url.strip(),
        "contact_name": recipient_name.strip(),
        "contact_email": to_email,
        "cv_path": str(cv_path),
        "cover_letter_path": str(cover_path) if cover_path else "",
        "status": "Applied" if email_ok else "Draft",
        "sent_date": today if email_ok else "",
        "response": "",
        "notes": notes,
        "source": source.strip() or "Quick Apply",
        "priority": "Medium",
    })
    windows_toast("Application emailed" if email_ok else "Application email failed",
                  f"{role} at {company}" + ("" if email_ok else f" - {str(email_result.get('error', ''))[:80]}"))
    return {
        "success": email_ok,
        "email_success": email_ok,
        "cc": cc_list,
        "email": email_result,
        "tracker_saved": True,
        "application_id": app_id,
        "cv_path": str(cv_path),
        "cover_letter_path": str(cover_path) if cover_path else "",
        "status": "Applied" if email_ok else "Draft",
    }


# ------------------------------------------------------------------ self tests
class FindEmailRequest(BaseModel):
    name: str
    company: str = ""


@app.post("/api/find_email")
def find_email_endpoint(req: FindEmailRequest) -> Dict[str, Any]:
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Name is required")
    company = req.company.strip()
    queries: List[str] = []
    if company:
        queries.append(f'"{name}" {company} email contact')
    queries.append(f'"{name}" professor university email contact')
    queries.append(f'"{name}" contact email')
    candidates: List[Dict[str, Any]] = []
    seen = set()
    for q in queries:
        try:
            data = _serpapi_get({"engine": "google", "q": q, "num": 10})
        except HTTPException:
            continue
        for r in data.get("organic_results") or []:
            blob = ((r.get("title") or "") + " " + (r.get("snippet") or ""))
            for em in re.findall(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", blob, re.I):
                clean = em.rstrip(".,;:)")
                low = clean.lower()
                if low in seen or re.search(r"\.(png|jpe?g|gif|svg|webp)$", clean, re.I):
                    continue
                seen.add(low)
                candidates.append({"email": clean, "source": (r.get("title") or "")[:90], "link": r.get("link") or ""})
            if len(candidates) >= 8:
                break
        if len(candidates) >= 8:
            break
    return {"candidates": candidates[:8]}


class TestSerpApiRequest(BaseModel):
    api_key: str = ""


@app.post("/api/test_serpapi")
def test_serpapi_endpoint(req: TestSerpApiRequest) -> Dict[str, Any]:
    key = (req.api_key or "").strip() or (config_module.get_config().serpapi_key or "")
    if not key:
        return {"success": False, "message": "API key not set - paste it in Settings and save first"}
    try:
        import urllib.parse
        import urllib.request

        url = "https://serpapi.com/search.json?" + urllib.parse.urlencode(
            {"engine": "google", "q": "test", "api_key": key})
        with urllib.request.urlopen(url, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except Exception as e:
        return {"success": False, "message": f"Connection failed: {e}"}
    if isinstance(data, dict) and data.get("error"):
        return {"success": False, "message": f"SerpAPI error: {data['error']}"}
    return {"success": True, "message": "SerpAPI connection successful"}


@app.post("/api/test_smtp")
def test_smtp_endpoint() -> Dict[str, Any]:
    cfg = config_module.get_config()
    if not cfg.smtp_user or not cfg.smtp_pass:
        return {"success": False, "message": "SMTP credentials not configured"}
    try:
        context = ssl.create_default_context()
        with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=10) as server:
            server.ehlo()
            server.starttls(context=context)
            server.ehlo()
            server.login(cfg.smtp_user, cfg.smtp_pass)
        return {"success": True, "message": "SMTP connection successful"}
    except Exception as e:
        return {"success": False, "message": f"SMTP test failed: {e}"}


@app.post("/api/test_opencode")
def test_opencode_endpoint() -> Dict[str, Any]:
    cfg = config_module.get_config()
    exe = shutil.which(cfg.open_code_path) or cfg.open_code_path
    try:
        proc = subprocess.run(
            [exe, "--version"], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=15
        )
        if proc.returncode == 0:
            version = (proc.stdout or proc.stderr).strip().splitlines()[0]
            return {"success": True, "message": f"OpenCode found: {version}"}
        return {"success": False, "message": f"OpenCode exited with code {proc.returncode}"}
    except Exception as e:
        return {"success": False, "message": f"OpenCode not found ({cfg.open_code_path}): {e}"}


@app.post("/api/test_reference_log")
def test_reference_log_endpoint() -> Dict[str, Any]:
    cfg = config_module.get_config()
    path = Path(cfg.reference_log_path)
    if path.exists():
        return {"success": True, "message": f"Reference log found ({path.stat().st_size} bytes)"}
    return {"success": False, "message": f"Reference log not found: {path}"}


# ------------------------------------------------------------------ notify API
@app.post("/api/notify")
def notify_endpoint(req: NotifyRequest) -> Dict[str, Any]:
    windows_toast(req.title, req.body)
    return {"status": "sent"}


# ------------------------------------------------------- frontend (single mode)
if DIST_DIR.exists():
    _assets_dir = DIST_DIR / "assets"
    if _assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(_assets_dir)), name="assets")

    @app.get("/favicon.svg", include_in_schema=False)
    def favicon() -> FileResponse:
        f = DIST_DIR / "favicon.svg"
        if f.exists():
            return FileResponse(str(f), media_type="image/svg+xml")
        raise HTTPException(status_code=404, detail="Not Found")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa_fallback(full_path: str) -> FileResponse:
        # SPA routing (BrowserRouter): unknown non-API paths serve index.html,
        # so direct loads/refreshes of /settings, /tracker, ... work.
        if full_path.startswith("api/") or "." in Path(full_path).suffix:
            raise HTTPException(status_code=404, detail="Not Found")
        return FileResponse(str(DIST_DIR / "index.html"))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=os.environ.get("HOST", "127.0.0.1"), port=8000)
