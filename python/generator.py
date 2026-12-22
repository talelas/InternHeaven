"""
PDF Generator using Typst for ATS-compatible CV and cover letter.
"""
import json
import subprocess
import tempfile
import textwrap
from pathlib import Path
from typing import Dict, Any, Optional
from dataclasses import asdict


# Legacy generator retained for reference only -- NOT used. It used to shadow
# the canonical generate_pdf() below (both were named generate_pdf, so the
# later definition silently won). The public generate_pdf() at the bottom of
# this file, backed by _generate_typst_source_simple, is the only live entry.
def _generate_pdf_legacy(cv_data: Dict[str, Any], cover_letter: Optional[str], output_path: str) -> str:
    """Legacy PDF generator (superseded; do not call)."""
    
    # Generate Typst source
    typst_source = _generate_typst_source(cv_data)
    
    # Write to temp file
    with tempfile.NamedTemporaryFile(mode='w', suffix='.typ', delete=False, encoding='utf-8') as f:
        f.write(typst_source)
        typst_file = f.name
    
    try:
        # Run typst compile
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        
        result = subprocess.run(
            ["typst", "compile", typst_file, str(output_path)],
            capture_output=True,
            text=True, encoding="utf-8", errors="replace",
            timeout=60
        )
        
        if result.returncode != 0:
            raise Exception(f"Typst compilation failed: {result.stderr}")
        
        return str(output_path)
    finally:
        # Clean up temp file
        try:
            Path(typst_file).unlink()
        except:
            pass


def _generate_typst_source(cv: Dict[str, Any]) -> str:
    """Legacy Typst source generator (unused; only called by _generate_pdf_legacy)."""
    
    personal = cv.get("personal_info", {})
    summary = cv.get("summary", "")
    skills = cv.get("skills", [])
    experience = cv.get("experience", [])
    education = cv.get("education", [])
    projects = cv.get("projects", [])
    publications = cv.get("publications", [])
    languages = cv.get("languages", [])
    
    # Helper to escape Typst special chars
    def esc(text: str) -> str:
        if not text:
            return ""
        return (text
            .replace("\\", "\\\\")
            .replace("#", "\\#")
            .replace("$", "\\$")
            .replace("@", "\\@")
            .replace("%", "\\%")
            .replace("_", "\\_")
            .replace("~", "\\~")
            .replace("^", "\\^")
            .replace("{", "\\{")
            .replace("}", "\\}"))
    
    # Build skills section
    skills_sections = []
    for cat in skills:
        cat_name = cat.get("category", "")
        skills_list = cat.get("skills", [])
        if skills_list:
            skills_str = ", ".join(skills_list)
            skills_sections.append(f"  *{esc(cat_name)}*: {esc(skills_str)}")
    
    skills_text = "\n".join(skills_sections) if skills_sections else ""
    
    # Build experience section
    exp_parts = []
    for exp in experience:
        title = exp.get("title", "")
        company = exp.get("company", "")
        location = exp.get("location", "")
        start = exp.get("start_date", "")
        end = exp.get("end_date", "") or "Present"
        desc = exp.get("description", [])
        techs = exp.get("technologies", [])
        
        period = f"{start} -- {end}"
        tech_str = f" *Technologies: {', '.join(techs)}*" if techs else ""
        desc_text = "\n".join([f"  - {esc(d)}" for d in desc])
        
        exp_parts.append(f"""= {esc(title)} at {esc(company)} ({esc(location)}) {{ {esc(period)} }}
{tech_str}
{desc_text}""")
    
    experience_text = "\n\n".join(exp_parts)
    
    # Education
    edu_parts = []
    for edu in education:
        degree = edu.get("degree", "")
        inst = edu.get("institution", "")
        loc = edu.get("location", "")
        grad = edu.get("graduation_date", "")
        details = edu.get("details", "")
        
        detail_text = f"\n  {details}" if details else ""
        edu_parts.append(f"""  - *{esc(degree)}*, {esc(inst)} ({esc(loc)}) -- {esc(grad)}{detail_text}""")
    
    education_text = "\n".join(edu_parts)
    
    # Projects
    proj_parts = []
    for proj in projects:
        name = proj.get("name", "")
        desc = proj.get("description", "")
        techs = proj.get("technologies", [])
        url = proj.get("url", "")
        highlights = proj.get("highlights", [])
        
        tech_str = f" *Tech: {', '.join(techs)}*" if techs else ""
        hl_str = "\n".join([f"    - {esc(h)}" for h in highlights]) if highlights else ""
        url_str = f"\n    *URL: {esc(url)}*" if url else ""
        
        proj_parts.append(f"""  - *{esc(name)}*{tech_str}
    {esc(desc)}
{hl_str}{url_str}""")
    
    projects_text = "\n".join(proj_parts)
    
    # Publications
    pub_parts = []
    for pub in publications:
        title = pub.get("title", "")
        venue = pub.get("venue", "")
        date = pub.get("date", "")
        authors = pub.get("authors", [])
        url = pub.get("url", "")
        
        auth_str = ", ".join(authors) if authors else ""
        url_str = f" -- {esc(url)}" if url else ""
        
        pub_parts.append(f"""  - *{esc(title)}* ({esc(venue)}, {esc(date)}){url_str}
    Authors: {esc(auth_str)}""")
    
    publications_text = "\n".join(pub_parts) if pub_parts else ""
    
    # Languages
    lang_parts = []
    for lang in languages:
        lang_name = lang.get("language", "")
        prof = lang.get("proficiency", "")
        lang_parts.append(f"  - {esc(lang_name)}: {esc(prof)}")
    
    languages_text = "\n".join(lang_parts)
    
    # Personal info
    name = "Talel Laarif"
    email = "talellaarif50\@gmail.com"
    phone = "+216 93 810 188"
    location = "Tunis, Tunisia"
    linkedin = "linkedin.com/in/laarif-talel"
    github = "github.com/talelas"
    
    typst = f"""#set page(margin: (left: 2cm, right: 2cm, top: 1.5cm, bottom: 1.5cm))
#set text(font: "Inter", size: 10.5pt, line-height: 1.4)
#set par(justify: true, spacing: 4pt)

#let header = {{
  align(center)[
    #text(size: 22pt, weight: 700)[{esc(name)}] \\
    #text(size: 9pt)[{esc(email)} | {esc(phone)} | {esc(location)} | {esc(linkedin)} | github.com/talelas]
  ]
  #v(4pt)
  #line(length: 100%, stroke: 0.5pt)
  #v(8pt)
}}

#show heading: it => [
  #set text(size: 12pt, weight: 700)
  #set par(spacing: 4pt)
  it
  #line(length: 100%, stroke: 0.5pt)
  #v(4pt)
]

#show link: it => {{
  set text(fill: rgb("#2563eb"))
  it
}}

{esc(name)} \\
{esc(email)} | {esc(phone)} | {esc(location)} | {esc(linkedin)} | github.com/talelas

= Summary
{esc(summary)}

= Technical Skills
{skills_text}

= Experience
{experience_text}

= Education
{education_text}

= Key Projects
{projects_text}

= Publications
{publications_text}

= Languages
{languages_text}

"""
    return typst


def _typ_escape(text: Any) -> str:
    """Escape Typst markup metacharacters in user/CV text."""
    s = str(text or "")
    return (s.replace("\\", "\\\\")
             .replace("*", "\\*").replace("_", "\\_").replace("@", "\\@")
             .replace("<", "\\<").replace(">", "\\>")
             .replace("#", "\\#").replace("$", "\\$"))


def _typ_join(items) -> str:
    return ", ".join(_typ_escape(v) for v in (items or []))


NAVY = "#17365D"


def _typ_section(title: str, body: str) -> str:
    """Section heading like the LaTeX original: navy bold + rule below."""
    return (f'#v(4pt)\n#text(size: 9pt, weight: "bold", fill: rgb("{NAVY}"))[{_typ_escape(title)}]\n'
            f'#line(length: 100%, stroke: 0.5pt)\n#v(2pt)\n{body}\n')


def _typ_entry(title: str, right: str = "", subtitle: str = "", bullets=None) -> str:
    """Entry row: bold title left, small right-aligned date, italic subtitle, bullets."""
    head = f"*{_typ_escape(title)}*"
    if right:
        head += f' #h(1fr) #text(size: 8pt)[{_typ_escape(right)}]'
    lines = [head + " \\"]
    if subtitle:
        lines.append(f"_{_typ_escape(subtitle)}_ \\")
    for b in bullets or []:
        if b:
            lines.append(f"- {_typ_escape(b)}")
    return "\n".join(lines) + "\n"


def _linkify(label: str, url: str) -> str:
    target = url if url.startswith(("http://", "https://")) else "https://" + url
    return f'#link("{target}")[{_typ_escape(label)}]'


def _clean_authors(authors) -> str:
    """Join authors, dropping '...'/'…' placeholders. A placeholder means the
    list was truncated in the source data, so render it as 'et al.' instead of
    a literal ellipsis (e.g. 'Talel Laarif, …' -> 'Talel Laarif et al.')."""
    cleaned: list[str] = []
    truncated = False
    for a in authors or []:
        s = str(a).strip().strip(",").strip()
        if s in {"...", "…", "..", "et al", "et al.", "etc", "etc."}:
            truncated = True
            continue
        if s:
            cleaned.append(s)
    if not cleaned:
        return ""
    joined = ", ".join(cleaned)
    return joined + " et al." if truncated else joined


def _publication_meta(pub: Dict[str, Any]) -> tuple[str, str]:
    """Return (right-aligned date, italic subtitle) for a publication.

    Venue goes in the subtitle with the authors; only the date is shown
    right-aligned. A bare year already present in the venue (e.g. date
    '2026' vs venue 'ICCAD 2026') is dropped so it is not repeated/smushing
    venue+date on one line ('ICCAD 2026 2026-03'). A fuller date such as
    '2026-03' is kept since it adds the month."""
    venue = str(pub.get("venue", "") or "").strip()
    date = str(pub.get("date", "") or "").strip()
    authors = _clean_authors(pub.get("authors") or [])
    right = date
    if date and venue and len(date) == 4 and date.isdigit() and date in venue:
        right = ""
    subtitle = " -- ".join(p for p in [venue, authors] if p)
    return right, subtitle


def _generate_typst_source_simple(cv: Dict[str, Any], cover_letter: Optional[str] = None) -> str:
    """One-page Typst CV matching the LaTeX format (9pt, navy, tight margins)."""

    personal = cv.get("personal_info", {}) or {}
    out: list[str] = []

    # --- Page / global style (LaTeX: 9pt extarticle, geometry 1.2cm/1.05cm) ---
    out.append("#set page(paper: \"a4\", margin: (left: 1.2cm, right: 1.2cm, top: 1.05cm, bottom: 1.05cm))\n")
    out.append('#set text(font: ("Latin Modern Roman", "Libertinus Serif"), size: 9pt)\n')
    out.append("#set par(justify: false, leading: 0.7em, spacing: 2pt)\n")
    out.append("#set list(indent: 12pt, body-indent: 1em)\n")
    out.append(f'#show link: set text(fill: rgb("{NAVY}"))\n')

    # --- Header ---
    name = (personal.get("name") or "Name").upper()
    headline = personal.get("headline") or cv.get("headline") or ""
    contacts: list[str] = []
    if personal.get("location"):
        contacts.append(_typ_escape(personal["location"]))
    if personal.get("github"):
        contacts.append(_linkify("GitHub", personal["github"]))
    if personal.get("linkedin"):
        contacts.append(_linkify("LinkedIn", personal["linkedin"]))
    if personal.get("email"):
        contacts.append(_typ_escape(personal["email"]))
    if personal.get("phone"):
        contacts.append(_typ_escape(personal["phone"]))
    header = [f'#text(size: 17pt, weight: "bold", fill: rgb("{NAVY}"))[{_typ_escape(name)}]']
    if headline:
        header.append(f'#text(weight: "bold")[{_typ_escape(headline)}]')
    header.append(" | ".join(contacts))
    out.append("#align(center)[\n" + " \\\n".join(header) + "\n]\n#v(2pt)\n")

    # --- Profile ---
    summary = (cv.get("summary") or "").strip()
    if summary:
        out.append(_typ_section("PROFILE", _typ_escape(summary)))

    # --- Education ---
    education = cv.get("education") or []
    if education:
        body = ""
        for edu in education:
            bullets = []
            if edu.get("location"):
                bullets.append(f"{edu['location']}.")
            if edu.get("details"):
                bullets.append(edu["details"])
            body += _typ_entry(edu.get("institution", ""), edu.get("graduation_date", ""),
                               edu.get("degree", ""), bullets) + "#v(2pt)\n"
        out.append(_typ_section("EDUCATION", body.rstrip()))

    # --- Research experience: publications first, then projects ---
    research_body = ""
    for pub in cv.get("publications") or []:
        right, subtitle = _publication_meta(pub)
        bullets = list(pub.get("highlights") or [])
        if not bullets and pub.get("description"):
            bullets = [pub["description"]]
        research_body += _typ_entry(pub.get("title", ""), right, subtitle, bullets) + "#v(2pt)\n"
    for proj in cv.get("projects") or []:
        subtitle = ", ".join(proj.get("technologies") or [])
        bullets = list(proj.get("highlights") or [])
        if not bullets and proj.get("description"):
            bullets = [proj["description"]]
        research_body += _typ_entry(proj.get("name", ""), "", subtitle, bullets) + "#v(2pt)\n"
    if research_body.strip():
        out.append(_typ_section("RESEARCH EXPERIENCE", research_body.rstrip()))

    # --- Selected technical experience ---
    experience = cv.get("experience") or []
    if experience:
        body = ""
        for exp in experience:
            title = exp.get("title", "")
            if exp.get("company"):
                title = f"{exp['company']} -- {title}" if title else exp["company"]
            dates = " -- ".join(p for p in [str(exp.get("start_date", "")).strip(),
                                            str(exp.get("end_date", "Present")).strip()] if p)
            bullets = list(exp.get("description") or [])
            if exp.get("technologies"):
                bullets.append("Technologies: " + ", ".join(exp["technologies"]))
            body += _typ_entry(title, dates, exp.get("location", ""), bullets) + "#v(2pt)\n"
        out.append(_typ_section("SELECTED TECHNICAL EXPERIENCE", body.rstrip()))

    # --- Technical skills ---
    skills = cv.get("skills") or []
    skill_lines = []
    for cat in skills:
        items = cat.get("skills") or []
        if items:
            skill_lines.append(f"*{_typ_escape(cat.get('category', ''))}:* {_typ_join(items)}")
    if skill_lines:
        out.append(_typ_section("TECHNICAL SKILLS", " \\\n".join(skill_lines)))

    # --- Awards and languages ---
    awards = cv.get("awards") or []
    languages = cv.get("languages") or []
    if awards or languages:
        parts = []
        if awards:
            award_strs = []
            for a in awards:
                if isinstance(a, dict):
                    award_strs.append(" -- ".join(p for p in [str(a.get("name", "")).strip(),
                                                              str(a.get("result") or a.get("detail") or "").strip()] if p))
                else:
                    award_strs.append(str(a))
            parts.append(" | ".join(_typ_escape(a) for a in award_strs if a))
        if languages:
            lang_strs = []
            for lang in languages:
                prof = str(lang.get("proficiency", "")).strip()
                lang_strs.append(f"{lang.get('language', '')} ({prof})" if prof else f"{lang.get('language', '')}")
            parts.append(" | ".join(_typ_escape(l) for l in lang_strs if l))
        title = "AWARDS AND LANGUAGES" if awards else "LANGUAGES"
        out.append(_typ_section(title, "\n\n".join(parts)))

    # --- Cover letter (separate page, only when supplied) ---
    letter = cover_letter if cover_letter is not None else cv.get("cover_letter")
    if isinstance(letter, str) and letter.strip():
        letter_body = ""
        for para in letter.strip().split("\n\n"):
            p = para.strip()
            if p:
                letter_body += _typ_escape(p.replace("\n", " ")) + "\n\n#v(6pt)\n"
        if letter_body.strip():
            out.append("#pagebreak()\n")
            out.append(_typ_section("COVER LETTER", letter_body.rstrip()))

    return "".join(out)


def generate_pdf(cv_data: Dict[str, Any], cover_letter: Optional[str], output_path: str) -> str:
    """Generate PDF from CV data using Typst."""
    
    # Generate Typst source
    typst_source = _generate_typst_source_simple(cv_data, cover_letter)
    
    # Write to temp file
    with tempfile.NamedTemporaryFile(mode='w', suffix='.typ', delete=False, encoding='utf-8') as f:
        f.write(typst_source)
        typst_file = f.name
    
    try:
        # Run typst compile
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        
        result = subprocess.run(
            ["typst", "compile", typst_file, str(output_path)],
            capture_output=True,
            text=True, encoding="utf-8", errors="replace",
            timeout=60
        )
        
        if result.returncode != 0:
            raise Exception(f"Typst compilation failed: {result.stderr}")
        
        return str(output_path)
    finally:
        # Clean up temp file
        try:
            Path(typst_file).unlink()
        except:
            pass


def generate_cover_letter_pdf(cover_letter: str, output_path: str) -> str:
    """Generate cover letter PDF."""
    
    paragraphs = [p.strip() for p in (cover_letter or "").split("\n\n") if p.strip()]
    if not paragraphs:
        raise Exception("Cover letter text is empty")
    body_parts = []
    for para in paragraphs:
        lines = [_typ_escape(l.strip()) for l in para.splitlines() if l.strip()]
        body_parts.append(" \\\n".join(lines))
    body_md = "\n\n".join(body_parts)

    typst_source = """#set page(margin: 2.5cm)
#set text(font: ("Latin Modern Roman", "Libertinus Serif"), size: 11pt)
#set par(justify: true, leading: 0.8em, spacing: 6pt)

#align(left)[
  Talel Laarif \
  talellaarif50\@gmail.com | +216 93 810 188 \
  Tunis, Tunisia | linkedin.com/in/laarif-talel | github.com/talelas
]
#v(4pt)
#line(length: 100%, stroke: 0.5pt)
#v(12pt)

#align(right)[#datetime.today().display("[day]/[month]/[year]")]

#v(12pt)

""" + body_md + "\n"

    with tempfile.NamedTemporaryFile(mode='w', suffix='.typ', delete=False, encoding='utf-8') as f:
        f.write(typst_source)
        typst_file = f.name
    
    try:
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        
        result = subprocess.run(
            ["typst", "compile", typst_file, str(output_path)],
            capture_output=True,
            text=True, encoding="utf-8", errors="replace",
            timeout=60
        )
        
        if result.returncode != 0:
            raise Exception(f"Typst compilation failed: {result.stderr}")
        
        return str(output_path)
    finally:
        try:
            Path(typst_file).unlink()
        except:
            pass


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 2:
        cv_json = sys.argv[1]
        output = sys.argv[2]
        cover = sys.argv[3] if len(sys.argv) > 3 else None
        
        cv = json.loads(cv_json)
        result = generate_pdf(json.loads(cv_json), sys.argv[3] if len(sys.argv) > 3 else None, sys.argv[2])
        print(result)
    else:
        print("Usage: python generator.py <cv_json> <output_path> [cover_letter]")
