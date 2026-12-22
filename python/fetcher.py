"""
Job fetcher module for internship boards.
Supports: LinkedIn, Indeed, Welcome to the Jungle, Glassdoor, company career pages.
"""
import asyncio
import json
import re
from datetime import datetime
from typing import Optional, Dict, Any, List
from dataclasses import dataclass, asdict
from urllib.parse import urlparse, parse_qs
import uuid


@dataclass
class JobDetails:
    id: str
    url: str
    title: str
    company: str
    location: str
    description: str
    requirements: List[str]
    application_url: str
    posted_date: Optional[str]
    source: str
    raw_html: Optional[str] = None


def _clean_url(url: str) -> str:
    """Truncate accidental doubled URLs (paste into a pre-filled field)."""
    u = (url or "").strip()
    for scheme in ("https://", "http://"):
        idx = u.find(scheme, 8)
        if idx > 0:
            return u[:idx].rstrip("/")
    return u


async def _launch_chromium(p):
    """Prefer Edge where available (Windows); fall back to bundled Chromium (Docker/Linux)."""
    try:
        return await p.chromium.launch(headless=True, channel="msedge")
    except Exception:
        return await p.chromium.launch(headless=True)


async def fetch_job(url: str) -> Dict[str, Any]:
    """Fetch job details from a URL."""
    url = _clean_url(url)
    parsed = urlparse(url)
    domain = parsed.netloc.lower()
    
    if "linkedin.com" in domain:
        return await _fetch_linkedin(url)
    elif "indeed.com" in domain:
        return await _fetch_indeed(url)
    elif "welcometothejungle.com" in domain or "wttj" in domain:
        return await _fetch_wttj(url)
    elif "glassdoor.com" in domain:
        return await _fetch_glassdoor(url)
    else:
        # Generic fallback
        return await _fetch_generic(url)


async def _fetch_linkedin(url: str) -> Dict[str, Any]:
    """Fetch job from LinkedIn using Playwright."""
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        return _mock_job_data("LinkedIn", url)
    
    async with async_playwright() as p:
        browser = await _launch_chromium(p)
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        )
        page = await context.new_page()
        
        try:
            await page.goto(url, wait_until="networkidle", timeout=30000)
            await page.wait_for_selector(".job-details-jobs-unified-top-card__job-title", timeout=10000)
            
            # Extract job details
            title = await page.locator(".job-details-jobs-unified-top-card__job-title").text_content()
            company = await page.locator(".job-details-jobs-unified-top-card__company-name").text_content()
            location = await page.locator(".job-details-jobs-unified-top-card__bullet").first.text_content()
            
            # Get description
            try:
                await page.click("button:has-text('Show more')")
            except Exception:
                pass
            await page.wait_for_timeout(1000)
            description = await page.locator(".jobs-description-content__text").text_content()
            
            # Extract requirements
            requirements = []
            req_elements = await page.locator(".jobs-description-content__text li").all_text_contents()
            requirements = [r.strip() for r in req_elements if r.strip()]
            
            return {
                "id": str(uuid.uuid4()),
                "url": url,
                "title": title.strip() if title else "Unknown Title",
                "company": company.strip() if company else "Unknown Company",
                "location": location.strip() if location else "Unknown Location",
                "description": description.strip() if description else "",
                "requirements": requirements,
                "application_url": url,
                "posted_date": None,
                "source": "LinkedIn",
                "raw_html": None
            }
        except Exception as e:
            return _mock_job_data("LinkedIn", url, str(e))
        finally:
            await browser.close()


async def _fetch_indeed(url: str) -> Dict[str, Any]:
    """Fetch job from Indeed."""
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        return _mock_job_data("Indeed", url)
    
    async with async_playwright() as p:
        browser = await _launch_chromium(p)
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        )
        page = await context.new_page()
        
        try:
            await page.goto(url, wait_until="networkidle", timeout=30000)
            await page.wait_for_selector("[data-testid='jobsearch-JobInfoHeader-title']", timeout=10000)
            
            title = await page.locator("[data-testid='jobsearch-JobInfoHeader-title']").text_content()
            company = await page.locator("[data-testid='jobsearch-CompanyName']").text_content()
            location = await page.locator("[data-testid='jobsearch-JobInfoHeader-location']").text_content()
            
            description = await page.locator("#jobDescriptionText").text_content()
            
            return {
                "id": str(uuid.uuid4()),
                "url": url,
                "title": title.strip() if title else "Unknown Title",
                "company": company.strip() if company else "Unknown Company",
                "location": location.strip() if location else "Unknown Location",
                "description": description.strip() if description else "",
                "requirements": [],
                "application_url": url,
                "posted_date": None,
                "source": "Indeed",
                "raw_html": None
            }
        except Exception as e:
            return _mock_job_data("Indeed", url, str(e))
        finally:
            await browser.close()


async def _fetch_wttj(url: str) -> Dict[str, Any]:
    """Fetch job from Welcome to the Jungle."""
    return _mock_job_data("Welcome to the Jungle", url)


async def _fetch_glassdoor(url: str) -> Dict[str, Any]:
    """Fetch job from Glassdoor."""
    return _mock_job_data("Glassdoor", url)


_GENERIC_SITE_NAMES = {"jobs", "linkedin", "indeed", "glassdoor", "welcome to the jungle", "wttj", "jobteaser"}


def _resolve_company(site_name: str, raw_title: str, first_line: str, url: str) -> str:
    """Resolve employer name from page signals, skipping job-platform names."""
    import re

    sn = (site_name or "").strip()
    if sn.lower().endswith(" careers"):
        sn = sn[: -len(" careers")].strip()
    if sn and sn.lower() not in _GENERIC_SITE_NAMES:
        return sn
    # "Company - Job Title ..." page-title convention (e.g. Lucca job boards).
    if raw_title and " - " in raw_title:
        left = raw_title.split(" - ")[0].strip()
        if 1 <= len(left.split()) <= 4 and not re.search(r"\d", left):
            return left
    # First short line of the main content is often the employer name.
    fl = (first_line or "").strip()
    if 1 <= len(fl.split()) <= 4 and len(fl) <= 40 and not re.search(r"\d|http|www\.", fl, re.I):
        return fl
    host = urlparse(url).netloc.replace("www.", "")
    root = host.split(".")[0] if host else ""
    if root.lower() == "metacareers":
        return "Meta"
    if root.lower() in _GENERIC_SITE_NAMES:
        return ""
    return root.capitalize() if root else ""


def _extract_location(text_head: str) -> str:
    """Best-effort 'City, ZIP, Country' location from the top of page text."""
    import re

    m = re.search(r"([A-ZÀ-Ÿ][\wÀ-ÿ' -]{2,40},\s*\d{5}(?:,\s*[A-ZÀ-Ÿ][\wÀ-ÿ'-]{1,28})?)", text_head or "")
    return m.group(1).strip() if m else ""


def _fetch_via_http(url: str) -> Optional[Dict[str, Any]]:
    """Plain-HTTP fallback when browser automation times out. Returns None
    when the page cannot be fetched or has no usable text."""
    import html as html_lib
    import re
    import urllib.request

    try:
        req = urllib.request.Request(url, headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        })
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
    except Exception:
        return None

    def meta(prop: str) -> str:
        m = (re.search(rf'property=["\']{prop}["\']\s+content=["\']([^"\']+)', raw)
             or re.search(rf'content=["\']([^"\']+)["\']\s+property=["\']{prop}["\']', raw))
        return html_lib.unescape(m.group(1)).strip() if m else ""

    title = meta("og:title")
    if not title:
        m = re.search(r"<title[^>]*>(.*?)</title>", raw, re.S | re.I)
        title = html_lib.unescape(m.group(1)).strip().split(" - ")[0].strip() if m else ""
    _tm = re.search(r"<title[^>]*>(.*?)</title>", raw, re.S | re.I)
    _raw_title = html_lib.unescape(_tm.group(1)).strip() if _tm else ""
    company = _resolve_company(meta("og:site_name"), _raw_title, "", url)

    main_m = re.search(r"<main[^>]*>(.*?)</main>", raw, re.S | re.I)
    chunk = main_m.group(1) if main_m else raw
    text = re.sub(r"<script.*?</script>|<style.*?</style>|<noscript.*?</noscript>", " ", chunk, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html_lib.unescape(re.sub(r"\s+", " ", text)).strip()
    if len(text) < 100:
        return None
    return {
        "id": str(uuid.uuid4()),
        "url": url,
        "title": title or "Unknown Title",
        "company": company or "Unknown Company",
        "location": _extract_location(text[:4000]),
        "description": text[:5000],
        "requirements": [],
        "application_url": url,
        "posted_date": None,
        "source": "Generic",
        "raw_html": None,
    }


async def _fetch_generic(url: str) -> Dict[str, Any]:
    """Generic fallback fetcher: real title/company/main-content extraction."""
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        return _mock_job_data("Generic", url)

    async with async_playwright() as p:
        try:
            browser = await _launch_chromium(p)
        except Exception as e:
            http_result = _fetch_via_http(url)
            if http_result:
                return http_result
            return _mock_job_data("Generic", url, str(e))
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        )
        page = await context.new_page()

        try:
            # domcontentloaded + short settle: many sites never reach
            # networkidle (analytics/fonts), which used to time out -> mock.
            # One retry on transient timeouts before giving up to HTTP.
            try:
                await page.goto(url, wait_until="domcontentloaded", timeout=45000)
            except Exception:
                await page.wait_for_timeout(1500)
                await page.goto(url, wait_until="domcontentloaded", timeout=45000)
            await page.wait_for_timeout(2500)

            # Expand hidden job details when present (e.g. Meta application
            # pages hide the description behind a "View job details" toggle).
            for label in ("View job details", "Job details", "Show details"):
                try:
                    btn = page.get_by_text(label, exact=False).first
                    if await btn.count():
                        await btn.click(timeout=3000)
                        await page.wait_for_timeout(1800)
                        break
                except Exception:
                    pass

            # Title: og:title, then h1, then <title> before the first " - ".
            title = ""
            for sel, is_meta in (("meta[property='og:title']", True), ("h1", False)):
                try:
                    el = await page.query_selector(sel)
                    if el:
                        raw = await el.get_attribute("content") if is_meta else await el.inner_text()
                        title = (raw or "").strip()
                        if title:
                            break
                except Exception:
                    pass
            if not title:
                raw_title = await page.title()
                title = raw_title.split(" - ")[0].strip() if raw_title else ""

            # Company resolved after body extraction (needs first line too).
            site_name = ""
            try:
                el = await page.query_selector("meta[property='og:site_name']")
                if el:
                    site_name = (await el.get_attribute("content") or "").strip()
            except Exception:
                pass
            raw_title = await page.title()

            # Content: prefer <main>/<article> (skips nav/footer chrome).
            body_text = ""
            for sel in ("main", "article", "[role='main']"):
                try:
                    loc = page.locator(sel)
                    if await loc.count():
                        t = await loc.first.inner_text(timeout=5000)
                        if t and len(t) > 200:
                            body_text = t
                            break
                except Exception:
                    pass
            if not body_text:
                body_text = await page.locator("body").inner_text()

            # Application-form pages (e.g. Meta Careers) expose the real job
            # text mainly in og:description; prepend it when body looks like a form.
            if len(body_text) < 800 or "Upload your resume" in body_text[:800] or "First name" in body_text[:800]:
                try:
                    el = await page.query_selector("meta[property='og:description']")
                    if el:
                        og_desc = (await el.get_attribute("content") or "").strip()
                        if og_desc and og_desc not in body_text:
                            body_text = og_desc + "\n\n" + body_text
                except Exception:
                    pass

            first_line = body_text.splitlines()[0] if body_text.strip() else ""
            company = _resolve_company(site_name, raw_title, first_line, url)
            location = _extract_location(body_text[:4000])

            return {
                "id": str(uuid.uuid4()),
                "url": url,
                "title": title or "Unknown Title",
                "company": company or "Unknown Company",
                "location": location,
                "description": body_text[:5000] if body_text else "",
                "requirements": [],
                "application_url": url,
                "posted_date": None,
                "source": "Generic",
                "raw_html": None
            }
        except Exception as e:
            http_result = _fetch_via_http(url)
            if http_result:
                return http_result
            return _mock_job_data("Generic", url, str(e))
        finally:
            await browser.close()


def _mock_job_data(source: str, url: str, error: str = "") -> Dict[str, Any]:
    """Placeholder returned when fetching fails. Marked with fetch_error so
    the UI shows an honest failure instead of fabricated job details."""
    return {
        "id": str(uuid.uuid4()),
        "url": url,
        "title": "Unknown Title",
        "company": "Unknown Company",
        "location": "",
        "description": f"Fetch failed: {error}" if error else "Fetch unavailable.",
        "requirements": [],
        "application_url": url,
        "posted_date": None,
        "source": source,
        "raw_html": None,
        "fetch_error": error or "Fetch unavailable"
    }


# Synchronous wrapper for Tauri commands
_fetch_job_async = fetch_job


def fetch_job(url: str) -> Dict[str, Any]:
    """Synchronous wrapper for Tauri command."""
    try:
        return asyncio.run(_fetch_job_async(url))
    except RuntimeError:
        # If already in event loop, create new one
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            return loop.run_until_complete(_fetch_job_async(url))
        finally:
            loop.close()


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        url = sys.argv[1]
        result = fetch_job(url)
        print(json.dumps(result, indent=2))
    else:
        print("Usage: python fetcher.py <url>")