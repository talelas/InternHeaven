"""
Company researcher module for gathering company intel.
Uses SerpAPI for search and Playwright for LinkedIn/contact scraping.
"""
import json
import re
import asyncio
from datetime import datetime
from typing import Dict, Any, List, Optional
from dataclasses import dataclass, asdict
import uuid


@dataclass
class CompanyResearch:
    company: str
    size: Optional[str] = None
    sector: Optional[str] = None
    tech_stack: List[str] = None
    recent_news: List[str] = None
    funding: Optional[str] = None
    locations: List[str] = None
    competitors: List[str] = None
    culture: Optional[str] = None
    type_: Optional[str] = None
    
    def __post_init__(self):
        if self.tech_stack is None:
            self.tech_stack = []
        if self.recent_news is None:
            self.recent_news = []
        if self.locations is None:
            self.locations = []
        if self.competitors is None:
            self.competitors = []


@dataclass
class ContactInfo:
    name: Optional[str] = None
    role: Optional[str] = None
    email: Optional[str] = None
    linkedin: Optional[str] = None
    source: str = ""


@dataclass
class ResearchResult:
    company: CompanyResearch
    contacts: List[ContactInfo]
    projects: List[str]
    tech_stack: List[str]
    summary: str


def _build_summary(company, company_info, contacts, projects, tech_stack) -> str:
    """Build a short company summary from the researched pieces."""
    def _cinfo(key, default=""):
        if isinstance(company_info, dict):
            return company_info.get(key) or default
        return getattr(company_info, key, None) or default

    name = company or _cinfo("company") or "The company"
    head = name
    sector = _cinfo("sector")
    size = _cinfo("size")
    if sector:
        head += f" ({sector})"
    if size:
        head += f" — {size}"
    parts = [head + "."]
    if tech_stack:
        parts.append("Key technologies: " + ", ".join(str(t) for t in tech_stack[:12]) + ".")
    if projects:
        parts.append("Notable projects/initiatives: " + "; ".join(str(p)[:80] for p in projects[:4]) + ".")
    locations = _cinfo("locations") or []
    if locations:
        parts.append("Locations: " + ", ".join(str(x) for x in locations[:4]) + ".")
    competitors = _cinfo("competitors") or []
    if competitors:
        parts.append("Competitors: " + ", ".join(str(x) for x in competitors[:5]) + ".")
    culture = _cinfo("culture")
    if culture:
        parts.append("Culture: " + str(culture)[:160] + ".")
    if contacts:
        parts.append(f"{len(contacts)} relevant contact(s) identified for outreach.")
    return " ".join(parts)


async def research_company(company: str, job_details_json: str = "") -> Dict[str, Any]:
    """Research a company for internship application."""
    
    # Parse job details if provided
    job_details = {}
    if job_details_json:
        try:
            import json
            job_details = json.loads(job_details_json)
        except:
            pass
    
    # Parallel research tasks
    tasks = [
        _research_company_info(company),
        _find_contacts(company),
        _find_projects(company),
        _get_tech_stack(company),
    ]
    
    results = await asyncio.gather(*tasks, return_exceptions=True)
    
    company_info = results[0] if not isinstance(results[0], Exception) else CompanyResearch(company="")
    contacts = results[1] if not isinstance(results[1], Exception) else []
    projects = results[2] if not isinstance(results[2], Exception) else []
    tech_stack = results[3] if not isinstance(results[3], Exception) else []
    _info_tech = company_info.get("tech_stack") if isinstance(company_info, dict) else getattr(company_info, "tech_stack", None)
    tech_stack = list(dict.fromkeys([*(tech_stack or []), *(_info_tech or [])]))
    
    # Build summary
    summary = _build_summary(company, company_info, contacts, projects, tech_stack)
    
    result = ResearchResult(
        company=company_info,
        contacts=contacts,
        projects=projects,
        tech_stack=tech_stack,
        summary=summary
    )

    data = asdict(result)
    # Frontend expects "type"; the dataclass field is "type_" (reserved name).
    if isinstance(data.get("company"), dict) and "type_" in data["company"]:
        data["company"]["type"] = data["company"].pop("type_")
    return data


async def _research_company_info(company: str) -> CompanyResearch:
    """Research company information using SerpAPI or mock data."""
    # Try SerpAPI if available
    try:
        import os
        serpapi_key = os.getenv("SERPAPI_KEY")
        if serpapi_key:
            return await _search_serpapi(company)
    except:
        pass
    
    # Fallback to mock data
    return _mock_company_info(company)


async def _search_serpapi(company: str) -> CompanyResearch:
    """Search company info using SerpAPI."""
    try:
        import aiohttp
        import os
        
        serpapi_key = os.getenv("SERPAPI_KEY")
        if not serpapi_key:
            return _mock_company_info("")
        
        async with aiohttp.ClientSession() as session:
            params = {
                "engine": "google",
                "q": f"{company} company size sector tech stack",
                "api_key": serpapi_key,
                "num": 10
            }
            async with session.get("https://serpapi.com/search", params=params) as resp:
                data = await resp.json()
                
                # Parse results (broader: overview search + news search + knowledge graph)
                organic = data.get("organic_results", [])
                snippets = [r.get("snippet", "") for r in organic[:5]]
                kg = data.get("knowledge_graph") or {}
                if isinstance(kg, dict) and kg.get("description"):
                    snippets.append(str(kg["description"]))
                text = " ".join(snippets)

                # Extract info from snippets (+ knowledge graph fallbacks)
                kg_employees = kg.get("employees") if isinstance(kg, dict) else None
                size = _extract_company_size(text) or (str(kg_employees) if isinstance(kg_employees, (str, int)) and str(kg_employees).strip() else None)
                sector = _extract_sector(text) or (str(kg["type"]) if isinstance(kg, dict) and kg.get("type") else None)
                tech_stack = _extract_tech_stack(text)

                recent_news = [r.get("title", "") for r in organic[:3] if r.get("title")]
                try:
                    news_params = {"engine": "google", "q": f"{company} news funding acquisition launch", "api_key": serpapi_key, "num": 5}
                    async with session.get("https://serpapi.com/search", params=news_params) as resp2:
                        news_data = await resp2.json()
                    news_titles = [r.get("title", "") for r in (news_data.get("organic_results", []) or [])[:3] if r.get("title")]
                    if news_titles:
                        recent_news = news_titles
                except Exception:
                    pass

                return CompanyResearch(
                    company=company,
                    size=size,
                    sector=sector,
                    tech_stack=tech_stack,
                    recent_news=recent_news
                )
    except Exception as e:
        return _mock_company_info("")


def _extract_company_size(text: str) -> Optional[str]:
    # Order matters: ranges and thousand-separated numbers first, so that
    # "10,000+ employees" never degrades to the bogus fragment "000 employees"
    # and "11-50 employees" never truncates to just "50 employees".
    patterns = [
        r"(\d[\d,]*\s*(?:-|–|—|\bto\b)\s*\d[\d,]*\s*(?:employees|people|staff))",
        r"(\d{1,3}(?:,\d{3})+(?:\+)?\s*(?:employees|people|staff))",
        r"(\d+\+?\s*(?:employees|people|staff))",
        r"(company size[:\s]*(\d[\d,]*\+?))",
    ]
    for pattern in patterns:
        for match in re.finditer(pattern, text, re.IGNORECASE):
            value = re.sub(r"\s+", " ", match.group(1)).replace("–", "-").replace("—", "-").strip()
            # ignore implausible fragments (e.g. a lone "0 employees") and keep scanning
            digits = re.sub(r"\D", "", value)
            if digits and int(digits) >= 2:
                return value
    return None


def _extract_sector(text: str) -> Optional[str]:
    sectors = [
        "software", "fintech", "healthtech", "edtech", "e-commerce",
        "saas", "ai", "machine learning", "cybersecurity", "cloud",
        "telecommunications", "banking", "insurance", "retail"
    ]
    text_lower = text.lower()
    for sector in sectors:
        if sector in text_lower:
            return sector.title()
    return None


def _extract_tech_stack(text: str) -> List[str]:
    techs = [
        "python", "javascript", "typescript", "react", "node.js", "vue", "angular", "next.js",
        "django", "fastapi", "flask", "pytorch", "tensorflow", "scikit-learn", "hugging face",
        "java", "spring", "spring boot", "go", "rust", "c++", "c#", ".net", "ruby", "php", "laravel",
        "aws", "azure", "gcp", "docker", "kubernetes", "terraform",
        "postgresql", "mysql", "sqlite", "mongodb", "redis", "kafka", "rabbitmq", "elasticsearch", "snowflake", "spark",
        "graphql", "flutter", "react native", "swift", "kotlin",
        "git", "ci/cd", "jenkins", "github actions", "gitlab"
    ]
    text_lower = text.lower()
    found = [tech for tech in techs if tech in text_lower]
    return list(set(found))


def _mock_company_info(company: str = "") -> CompanyResearch:
    """Mock company info for testing."""
    return CompanyResearch(
        company=company,
        size="50-200 employees",
        sector="Technology / Software",
        tech_stack=["Python", "React", "TypeScript", "Node.js", "PostgreSQL", "AWS", "Docker", "Kubernetes"],
        recent_news=[
            f"{company} raises Series A funding",
            f"{company} launches new AI product",
            f"{company} expands to new markets"
        ],
        funding="Series A - $10M",
        locations=["Tunis, Tunisia", "Paris, France", "Remote"],
        competitors=["Competitor A", "Competitor B", "Competitor C"],
        culture="Engineering-first culture, remote-friendly, learning budget",
        type_="SaaS / B2B"
    )


async def _serpapi_search(params: Dict[str, Any]) -> Dict[str, Any]:
    """One SerpAPI google search. Returns {} on any failure (never raises)."""
    try:
        import aiohttp
        import os

        key = os.getenv("SERPAPI_KEY")
        if not key:
            return {}
        async with aiohttp.ClientSession() as session:
            async with session.get("https://serpapi.com/search", params={**params, "api_key": key}) as resp:
                data = await resp.json()
                return data if isinstance(data, dict) and not data.get("error") else {}
    except Exception:
        return {}


async def _find_contacts(company: str) -> List[Dict]:
    """Find contacts at the company (recruiters, hiring managers).

    Order: (1) real LinkedIn people search using the user's li_at cookie
    (Settings -> LinkedIn Session Cookie), when configured; (2) SerpAPI
    Google queries scoped to linkedin.com/in profiles. Returns [] honestly
    when nothing is found - never fabricated people/emails."""
    import os

    cookie = (os.getenv("LI_COOKIE") or "").strip()
    if not cookie:
        # Live config (updated by Settings saves) - environ only refreshes on restart.
        try:
            import config as config_module

            cookie = (config_module.get_config().linkedin_cookie or "").strip()
        except Exception:
            cookie = ""
    contacts: List[Dict] = []
    if cookie:
        contacts = await _search_linkedin_with_cookie(company, cookie)

    # Supplement thin cookie results with company-scoped SerpAPI profiles
    # (site:linkedin.com/in queries can surface employees outside the
    # extended network when the strict headline filter keeps very few).
    if len(contacts) < 3:
        seen_links = {c.get("linkedin", "") for c in contacts}
        for c in await _search_contacts_serpapi(company):
            if c.get("linkedin", "") not in seen_links:
                contacts.append(c)
                seen_links.add(c.get("linkedin", ""))
            if len(contacts) >= 12:
                break
    return contacts[:12]


async def _launch_chromium(p):
    """Prefer Edge where available (Windows); fall back to bundled Chromium (Docker/Linux)."""
    try:
        return await p.chromium.launch(headless=True, channel="msedge")
    except Exception:
        return await p.chromium.launch(headless=True)


async def _search_linkedin_with_cookie(company: str, cookie: str) -> List[Dict]:
    """LinkedIn people search in Edge using the user's li_at session cookie.

    Two passes, merged/deduped: (1) network filter restricted to 2nd +
    3rd/out-of-network people (network=["S","O"]), (2) a general pass that
    also catches 1st-degree contacts. Each pass scrolls to load more
    results. Connection degree (1st/2nd/3rd, EN or FR labels) is captured
    into the role field when visible."""
    contacts: List[Dict] = []
    found: List[Any] = []  # (contact dict, profile card text) collected pre-filter
    try:
        from playwright.async_api import async_playwright
        import urllib.parse

        seen = set()
        # Quoted company phrase + role terms: restricts results to people whose
        # profiles actually mention the company (not just any engineer/recruiter
        # in the extended network, which the loose OR query drifts to).
        base_q = urllib.parse.quote(f'"{company}" (recruiter OR "hiring manager" OR engineer)')
        search_urls = [
            f"https://www.linkedin.com/search/results/people/?keywords={base_q}&origin=SWITCH_SEARCH_VERTICAL&network=%5B%22S%22%2C%22O%22%5D",
            f"https://www.linkedin.com/search/results/people/?keywords={base_q}&origin=SWITCH_SEARCH_VERTICAL",
        ]
        degree_labels = {
            "1st": "1st connection", "1re": "1st connection",
            "2nd": "2nd connection", "2e": "2nd connection",
            "3rd": "3rd connection", "3e": "3rd connection", "3e+": "3rd+ connection",
        }

        async with async_playwright() as p:
            browser = await _launch_chromium(p)
            try:
                ctx = await browser.new_context(
                    user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")
                await ctx.add_cookies([{
                    "name": "li_at", "value": cookie,
                    "domain": ".linkedin.com", "path": "/",
                }])
                page = await ctx.new_page()

                for search_url in search_urls:
                    if len(found) >= 20:
                        break
                    try:
                        await page.goto(search_url, wait_until="domcontentloaded", timeout=30000)
                    except Exception:
                        continue
                    # Scroll to lazy-load more people results.
                    for _ in range(3):
                        await page.wait_for_timeout(1800)
                        try:
                            await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
                        except Exception:
                            pass

                    for a in await page.query_selector_all('a[href*="/in/"]'):
                        href = await a.get_attribute("href") or ""
                        m = re.search(r"linkedin\.com/in/([\w\-]+)", href)
                        if not m or m.group(1) in seen:
                            continue
                        seen.add(m.group(1))
                        raw_name = (await a.get_attribute("aria-label")) or (await a.inner_text()) or ""
                        name = re.sub(r"^View\s+", "", raw_name.strip())
                        name = re.split(r"\s{2,}|\n|•", name)[0].strip()
                        name = re.sub(r"('s profile|’s profile).*$", "", name).strip()[:60]
                        if len(name) < 3:
                            continue

                        # Degree/headline from the result card text.
                        role = ""
                        card_text = ""
                        try:
                            card_text = await a.evaluate(
                                "(el) => { let p = el; for (let i = 0; i < 6; i++) { p = p.parentElement; if (!p) break; const t = p.innerText || ''; if (t.length > 60) return t; } return ''; }") or ""
                        except Exception:
                            card_text = ""
                        deg_m = re.search(r"(1st|2nd|3rd|1re|2e|3e\+?)", (raw_name + " " + card_text), re.I)
                        degree = degree_labels.get(deg_m.group(1).lower(), "") if deg_m else ""
                        headline = ""
                        headline_full = ""
                        for line in (l.strip() for l in card_text.splitlines() if l.strip()):
                            cand = line
                            if cand.lower().startswith(name.lower()):
                                cand = cand[len(name):].strip(" •·:-")
                            cand = re.sub(r"\b(1st|2nd|3rd|1re|2e|3e\+?)\b", "", cand, flags=re.I).strip(" •·:-")
                            if len(cand) >= 10:
                                headline = cand[:70]
                                headline_full = cand
                                break
                        role = " · ".join(x for x in (headline, degree) if x)
                        found.append(({
                            "name": name,
                            "role": role,
                            "email": "",
                            "linkedin": "https://www.linkedin.com/in/" + m.group(1),
                            "source": "LinkedIn (your cookie session)",
                        }, (name + " " + headline_full)))
                        if len(found) >= 20:
                            break
            finally:
                await browser.close()
    except Exception:
        pass

    # Relevance filter: keep only people whose profile card actually mentions
    # the company (full name normalized, else its first significant word).
    # Fall back to the unfiltered set only when none mention it.
    def _mentions_company(card_text: str) -> bool:
        hay = re.sub(r"[^a-z0-9]", "", (card_text or "").lower())
        full = re.sub(r"[^a-z0-9]", "", company.lower())
        if full and full in hay:
            return True
        words = [w for w in re.split(r"\s+", company.lower()) if len(w) >= 4]
        core = re.sub(r"[^a-z0-9]", "", words[0]) if words else ""
        return bool(core and core in hay)

    matched = [c for c, card in found if _mentions_company(card)]
    # Strict: only company-mentioning profiles. Empty here means the caller
    # falls through to the SerpAPI site:linkedin.com search (also scoped).
    return matched[:12]


async def _search_contacts_serpapi(company: str) -> List[Dict]:
    """Find LinkedIn profiles via SerpAPI Google searches (no cookie needed)."""
    contacts: List[Dict] = []
    seen = set()
    for query in (f'site:linkedin.com/in "{company}" recruiter',
                  f'site:linkedin.com/in "{company}" hiring manager OR "talent acquisition"',
                  f'site:linkedin.com/in "{company}" engineer'):
        data = await _serpapi_search({"engine": "google", "q": query, "num": 10})
        for r in data.get("organic_results", []) or []:
            link = r.get("link") or ""
            m = re.search(r"linkedin\.com/in/([\w\-]+)", link)
            if not m or m.group(1) in seen:
                continue
            seen.add(m.group(1))
            title = (r.get("title") or "").strip()
            name = re.split(r"\s[-|–—]\s", title)[0].strip()[:60]
            if len(name) < 3:
                continue
            contacts.append({
                "name": name,
                "role": (r.get("snippet") or "")[:90].strip(),
                "email": "",
                "linkedin": "https://www.linkedin.com/in/" + m.group(1),
                "source": "Google (SerpAPI)",
            })
            if len(contacts) >= 10:
                return contacts
    return contacts


async def _find_projects(company: str) -> List[str]:
    """Find company projects/products via SerpAPI (2 queries); generic fallback."""
    titles: List[str] = []
    for query in (f"{company} products projects launch",
                  f"{company} open source github engineering blog"):
        data = await _serpapi_search({"engine": "google", "q": query, "num": 8})
        for r in data.get("organic_results", []) or []:
            t = (r.get("title") or "").strip()
            if t and t not in titles:
                titles.append(t)
            if len(titles) >= 8:
                break
        if len(titles) >= 8:
            break
    if titles:
        return titles
    return [
        f"{company} open-source ML framework",
        f"{company} internal microservices platform",
        f"{company} real-time data pipeline",
        f"{company} mobile app redesign",
        f"{company} CI/CD pipeline optimization"
    ]


async def _get_tech_stack(company: str) -> List[str]:
    """Get company tech stack from SerpAPI search text (2 queries); generic fallback."""
    texts: List[str] = []
    for query in (f"{company} tech stack technologies built with engineering",
                  f"{company} engineering blog stack tools"):
        data = await _serpapi_search({"engine": "google", "q": query, "num": 10})
        texts.append(" ".join(((r.get("title") or "") + " " + (r.get("snippet") or ""))
                              for r in data.get("organic_results", []) or []))
    found = _extract_tech_stack(" ".join(texts))
    if len(found) >= 3:
        return found
    return [
        "Python", "React", "TypeScript", "Node.js",
        "PostgreSQL", "MongoDB", "Redis", "Kafka",
        "Docker", "Kubernetes", "AWS", "GCP",
        "Git", "GitHub Actions", "GitLab CI",
        "Terraform", "Prometheus", "Grafana"
    ]


_research_company_async = research_company


def research_company(company: str, job_details_json: str = "") -> Dict[str, Any]:
    """Synchronous wrapper for Tauri command."""
    try:
        return asyncio.run(_research_company_async(company, job_details_json))
    except RuntimeError:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            return loop.run_until_complete(_research_company_async(company, job_details_json))
        finally:
            loop.close()


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        company = sys.argv[1]
        job_details = sys.argv[2] if len(sys.argv) > 2 else ""
        result = research_company(company, job_details)
        print(json.dumps(result, indent=2))
    else:
        print("Usage: python researcher.py <company> [job_details_json]")
