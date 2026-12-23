"""
CV Tailor module using OpenCode and PROJECT_REFERENCE_LOG.md as reference.
"""
import json
import os
import subprocess
import tempfile
import textwrap
from dataclasses import dataclass, asdict
from typing import Dict, Any, List, Optional
from pathlib import Path


@dataclass
class PersonalInfo:
    name: str = "Talel Laarif"
    email: str = "talellaarif50@gmail.com"
    phone: str = "+216 93 810 188"
    location: str = "Tunis, Tunisia"
    linkedin: str = "linkedin.com/in/laarif-talel"
    github: str = "github.com/talelas"
    website: Optional[str] = None


@dataclass
class SkillCategory:
    category: str
    skills: List[str]


@dataclass
class ExperienceEntry:
    title: str
    company: str
    location: str
    start_date: str
    end_date: Optional[str]
    description: List[str]
    technologies: List[str]


@dataclass
class EducationEntry:
    degree: str
    institution: str
    location: str
    graduation_date: str
    details: Optional[str] = None


@dataclass
class ProjectEntry:
    name: str
    description: str
    technologies: List[str]
    url: Optional[str]
    highlights: List[str]


@dataclass
class PublicationEntry:
    title: str
    venue: str
    date: str
    authors: List[str]
    url: Optional[str] = None


@dataclass
class LanguageEntry:
    language: str
    proficiency: str


@dataclass
class TailoredCV:
    personal_info: PersonalInfo
    summary: str
    skills: List[Dict]
    experience: List[Dict]
    education: List[Dict]
    projects: List[Dict]
    publications: List[Dict]
    languages: List[Dict]
    cover_letter: Optional[str] = None


def tailor_cv(request: Dict[str, Any]) -> Dict[str, Any]:
    """Tailor CV using OpenCode with PROJECT_REFERENCE_LOG.md as reference."""
    
    job = request.get("job", {})
    research = request.get("research", {})
    user_context = request.get("user_context", "")
    language = request.get("language", "en")
    generate_cover_letter = request.get("generate_cover_letter", False)
    
    # Build the prompt for OpenCode
    prompt = _build_tailoring_prompt(request)
    
    # Run OpenCode to tailor the CV
    try:
        tailored_data = _run_opencode_tailoring(prompt)
    except Exception as e:
        # Fallback to template-based tailoring
        tailored_data = _fallback_tailoring(request)
    
    # Generate cover letter if requested
    cover_letter = None
    if generate_cover_letter:
        cover_letter = _generate_cover_letter(request, tailored_data)
    
    # Build the final CV structure
    cv = _build_cv_structure(tailored_data, request)
    
    result = asdict(TailoredCV(
        personal_info=PersonalInfo(),
        summary=tailored_data.get("summary", ""),
        skills=tailored_data.get("skills", []),
        experience=tailored_data.get("experience", []),
        education=tailored_data.get("education", []),
        projects=tailored_data.get("projects", []),
        publications=tailored_data.get("publications", []),
        languages=tailored_data.get("languages", []),
        cover_letter=tailored_data.get("cover_letter")
    ))
    
    return asdict(TailoredCV(
        personal_info=PersonalInfo(),
        summary=tailored_data.get("summary", ""),
        skills=tailored_data.get("skills", []),
        experience=tailored_data.get("experience", []),
        education=tailored_data.get("education", []),
        projects=tailored_data.get("projects", []),
        publications=tailored_data.get("publications", []),
        languages=tailored_data.get("languages", []),
        cover_letter=cover_letter
    ))


def _reference_log_path() -> str:
    """Reference log path: env > live config > Windows default."""
    env = os.environ.get("REFERENCE_LOG_PATH", "").strip()
    if env:
        return env
    try:
        import config as config_module

        return config_module.get_config().reference_log_path
    except Exception:
        return r"C:\Users\HP\Downloads\cv things\Nouveau dossier\PROJECT_REFERENCE_LOG.md"


def _build_tailoring_prompt(request: Dict[str, Any]) -> str:
    """Build the prompt for OpenCode to tailor the CV."""
    
    job = request.get("job", {})
    research = request.get("research", {})
    user_context = request.get("user_context", "")
    language = request.get("language", "en")
    
    job_title = request.get("job", {}).get("title", "")
    company = request.get("job", {}).get("company", "")
    job_description = request.get("job", {}).get("description", "")
    requirements = request.get("job", {}).get("requirements", [])
    
    research_summary = request.get("research", {}).get("summary", "")
    tech_stack = request.get("research", {}).get("tech_stack", [])
    contacts = request.get("research", {}).get("contacts", [])
    projects = request.get("research", {}).get("projects", [])
    
    user_context_text = request.get("user_context", "")
    
    prompt = f"""You are an expert CV writer for internship applications. Tailor a one-page ATS-compatible CV for a specific internship application.

REFERENCE KNOWLEDGE BASE: The PROJECT_REFERENCE_LOG.md file contains all of Talel Laarif's projects, skills, publications, and achievements. Use this as the source of truth for all experience, projects, and skills. Always check the "Master CV Baseline" section at the end of that file FIRST for canonical awards, titles, dates and contacts, and never contradict it.

JOB DETAILS:
- Title: {request.get("job", {}).get("title", "Software Engineering Intern")}
- Company: {request.get("job", {}).get("company", "")}
- Location: {request.get("job", {}).get("location", "")}
- Description: {request.get("job", {}).get("description", "")[:2000]}
- Requirements: {", ".join(request.get("job", {}).get("requirements", []))}

COMPANY RESEARCH:
- Company: {request.get("job", {}).get("company", "")}
- Summary: {research.get("summary", "")}
- Tech Stack: {", ".join(research.get("tech_stack", []))}
- Contacts: {json.dumps(request.get("research", {}).get("contacts", []), indent=2)}
- Projects: {json.dumps(request.get("research", {}).get("projects", []), indent=2)}

USER CONTEXT:
{request.get("user_context", "No additional context provided.")}

LANGUAGE: {request.get("language", "en")}

INSTRUCTIONS:
1. Read the PROJECT_REFERENCE_LOG.md file at {_reference_log_path()}
2. Select the most relevant projects, skills, and experiences from the reference log that match this specific internship
3. Create a ONE-PAGE ATS-compatible CV tailored to this specific internship
4. Reorder skills, projects, and experience to highlight relevance to this specific role
5. Use keywords from the job description and company tech stack
6. Write a compelling summary (2-3 lines) highlighting fit for this specific role
7. Output as structured JSON matching the TailoredCV schema

OUTPUT FORMAT (JSON):
{{
  "summary": "2-3 line professional summary tailored to this role",
  "skills": [
    {{"category": "Programming Languages", "skills": ["Python", "TypeScript", "C++", "Rust"]}},
    {{"category": "Frameworks", "skills": ["React", "React Native", "Node.js", "FastAPI", "PyTorch"]}},
    {{"category": "Tools & Platforms", "skills": ["Docker", "Kubernetes", "AWS", "GCP", "Git", "Linux"]}},
    {{"category": "AI/ML", "skills": ["PyTorch", "TensorFlow", "Transformers", "RAG", "LLMs"]}},
    {{"category": "Embedded & Systems", "skills": ["STM32", "RTOS", "FreeRTOS", "C/C++", "FPGA"]}}
  ],
  "experience": [
    {{
      "title": "Software Engineering Intern",
      "company": "Orange Tunisie / OX4Labs",
      "location": "Tunis, Tunisia",
      "start_date": "2026-06",
      "end_date": "Present",
      "description": [
        "Led business-needs discovery and project scoping for Smart CapEx platform",
        "Built multi-objective RAN investment optimizer (coverage, capacity, financial return)",
        "Processed 100M+ hourly radio records, built reproducible data pipelines"
      ],
      "technologies": ["Python", "Gurobi", "PostgreSQL", "React", "TypeScript", "Docker"]
    }},
    {{
      "title": "Research Engineer - SISP",
      "company": "INSAT / Team Ceres",
      "location": "Tunis, Tunisia",
      "start_date": "2025-01",
      "end_date": "Present",
      "description": [
        "Designed C++ state machine for CubeSat inter-satellite protocol (SISP)",
        "Implemented Hankel-SVD anomaly detection and Kalman correction fusion",
        "Achieved 94.3% RMSE reduction, 85.6% improvement under 10% packet loss"
      ],
      "technologies": ["C++", "Python", "Kalman Filter", "SVD", "Dijkstra", "Mininet"]
    }}
  ],
  "education": [
    {{
      "degree": "Engineering Degree - Software Engineering & Information Systems",
      "institution": "INSAT - University of Carthage",
      "location": "Tunis, Tunisia",
      "graduation_date": "2024 - Present",
      "details": "Top 3% Year 1, Top 9% Year 2. Algorithms, OS, OOP, Databases, Distributed Systems, ML & Data Science"
    }}
  ],
  "projects": [
    {{
      "name": "SISP - Satellite Inter-Service Protocol",
      "description": "Autonomous CubeSat constellation protocol: sensor correction, relay, sensor borrowing. 273/273 C++ tests passing, 94.3% RMSE improvement.",
      "technologies": ["C++", "Python", "Kalman Filter", "SVD", "Mininet", "Dijkstra"],
      "url": "https://github.com/talelas/SISP",
      "highlights": ["273/273 tests pass", "94.3% RMSE reduction", "85.6% under 10% packet loss"]
    }},
    {{
      "name": "HydroPin - IoT Leak Detection",
      "description": "End-to-end IoT leak detection for irrigation: ESP32 + FastAPI + pressure-subspace detection. 0 false alarms in rehearsal.",
      "technologies": ["ESP32", "FastAPI", "MQTT", "PCA/SVD", "GNN", "Streamlit"],
      "url": "https://github.com/talelas/HydroPin",
      "highlights": ["0 false alarms", "Sub-metre M3 accuracy", "397 automated tests"]
    }}
  ],
  "publications": [
    {{
      "title": "Hybrid AI-Hardware Decision Framework for CubeSat Fault Prevention",
      "venue": "ICCAD 2026",
      "date": "2026-03",
      "authors": ["Talel Laarif", "et al."],
      "url": "https://iccad2026.org"
    }},
    {{
      "title": "PV & Wind Energy Forecasting Framework",
      "venue": "ICCAD 2026 (under review)",
      "date": "2026",
      "authors": ["Talel Laarif", "et al."],
      "url": ""
    }}
  ],
  "languages": [
    {{"language": "Arabic", "proficiency": "Native"}},
    {{"language": "French", "proficiency": "C1"}},
    {{"language": "English", "proficiency": "C1"}},
    {{"language": "German", "proficiency": "B1"}}
  ]
}}

IMPORTANT: 
- Output ONLY the JSON object, no markdown, no extra text
- All strings must be properly escaped for JSON
- Keep it to ONE PAGE when rendered
- Use ATS-friendly formatting (standard section headers, no tables/graphics)
- Prioritize relevance to the specific internship
- Include keywords from job description and company tech stack
- Never use "..." or "…" as an author placeholder; if the author list is truncated, end it with "et al."
"""
    return prompt


def _run_opencode_with_prompt(prompt: str, instruction: str) -> str:
    """Run OpenCode once with prompt + reference log attached; return stdout text."""
    reference_log = _reference_log_path()

    with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False, encoding='utf-8') as f:
        f.write(prompt)
        prompt_file = f.name

    try:
        # Resolve the real opencode.exe: a bare "opencode" fails on Windows
        # because CreateProcess cannot run the npm .cmd/.ps1 shims (WinError 2).
        import shutil
        exe = shutil.which("opencode") or "opencode"
        candidate = Path(exe).parent / "node_modules" / "opencode-ai" / "bin" / "opencode.exe"
        if candidate.exists():
            exe = str(candidate)

        # Current CLI: `opencode run [message..] -f <files>` (no --prompt flag,
        # no --model: use the configured default model).
        # Message must come before --file (its array greedily eats positionals).
        cmd = [
            exe,
            "run",
            instruction,
            "--file", reference_log,
            "--file", prompt_file
        ]

        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=300,
            cwd=str(Path(reference_log).parent)
        )

        if result.returncode != 0:
            raise Exception(f"OpenCode failed: {result.stderr}")
        return result.stdout.strip()
    finally:
        try:
            os.unlink(prompt_file)
        except:
            pass


def _run_opencode_tailoring(prompt: str) -> Dict[str, Any]:
    """Run OpenCode to tailor the CV."""
    try:
        output = _run_opencode_with_prompt(
            prompt,
            "Follow the instructions in the attached prompt file exactly and output only the JSON object.",
        )
    except Exception as e:
        raise Exception(f"OpenCode tailoring failed: {e}")
    # Extract JSON from output (might have extra text)
    start = output.find('{')
    end = output.rfind('}') + 1
    if start >= 0 and end > start:
        return json.loads(output[start:end])
    raise Exception("No valid JSON in OpenCode output")


def _fallback_tailoring(request: Dict[str, Any]) -> Dict[str, Any]:
    """Fallback tailoring when OpenCode is not available."""
    
    job = request.get("job", {})
    research = request.get("research", {})
    
    # Build a tailored CV using the reference log data
    return {
        "summary": f"Software engineering student at INSAT with expertise in AI/ML, embedded systems, and telecom. "
                   f"Led Smart CapEx project at Orange Tunisie (1st prize OSC 2026). "
                   f"Published at ICCAD 2026. Seeking {request.get('job', {}).get('title', 'Software Engineering Intern')} role at {request.get('job', {}).get('company', 'your company')}.",
        "skills": [
            {"category": "Programming Languages", "skills": ["Python", "TypeScript", "C++", "Rust", "JavaScript", "SQL"]},
            {"category": "Frameworks & Libraries", "skills": ["React", "React Native", "Node.js", "FastAPI", "PyTorch", "scikit-learn"]},
            {"category": "Cloud & DevOps", "skills": ["Docker", "Kubernetes", "AWS", "GCP", "Git", "GitHub Actions", "Linux"]},
            {"category": "AI/ML", "skills": ["PyTorch", "TensorFlow", "Transformers", "RAG", "LLMs", "Time Series Forecasting"]},
            {"category": "Embedded & Systems", "skills": ["STM32", "FreeRTOS", "C/C++", "FPGA", "Linux", "Docker"]},
            {"category": "Data & Optimization", "skills": ["Gurobi", "MILP", "Linear Programming", "Optimization", "PostgreSQL", "Redis"]}
        ],
        "experience": [
            {
                "title": "Project/Team Lead - Smart CapEx",
                "company": "Orange Tunisie / OX4Labs",
                "location": "Tunis, Tunisia",
                "start_date": "2026-06",
                "end_date": "Present",
                "description": [
                    "Led business-needs discovery and project scoping for Smart CapEx platform (Orange Summer Challenge 2026 - 1st Prize)",
                    "Built multi-objective RAN investment optimizer (coverage, capacity, congestion, financial return)",
                    "Processed 100M+ hourly radio records, built reproducible data pipelines with quality control",
                    "Formulated radio propagation, decongestion, QoS, and revenue models"
                ],
                "technologies": ["Python", "Gurobi", "PostgreSQL", "React", "TypeScript", "Docker", "Gurobi", "HiGHS"]
            },
            {
                "title": "Research Engineer - SISP Protocol",
                "company": "INSAT / Team Ceres (AESH 2026)",
                "location": "Tunis, Tunisia",
                "start_date": "2025-01",
                "end_date": "Present",
                "description": [
                    "Designed C++ state machine for CubeSat inter-satellite protocol (SISP)",
                    "Implemented Hankel-SVD anomaly detection and Kalman correction fusion",
                    "Achieved 94.3% RMSE reduction, 85.6% improvement under 10% packet loss"
                ],
                "technologies": ["C++", "Python", "Kalman Filter", "SVD", "Dijkstra", "Mininet", "Gurobi"]
            }
        ],
        "education": [
            {
                "degree": "Engineering Degree - Software Engineering & Information Systems",
                "institution": "INSAT - University of Carthage",
                "location": "Tunis, Tunisia",
                "graduation_date": "2024 - Present",
                "details": "Top 3% Year 1, Top 9% Year 2. Currently in Year 3 of 5 (GL3). Algorithms, OS, OOP, Databases, Distributed Systems, ML & Data Science, Electronics & Embedded. Key coursework: operations research, systems modelling, logic, algorithm complexity, protocol engineering, applied optimisation, data analysis, logic programming, advanced algorithms, co-design, Web APIs, non-relational databases."
            }
        ],
        "projects": [
            {
                "name": "SISP - Satellite Inter-Service Protocol",
                "description": "Autonomous CubeSat constellation protocol: sensor correction, relay, sensor borrowing. 273/273 C++ tests passing, 94.3% RMSE improvement.",
                "technologies": ["C++", "Python", "Kalman Filter", "SVD", "Mininet", "Dijkstra", "Gurobi"],
                "url": "https://github.com/talelas/SISP",
                "highlights": ["273/273 tests pass", "94.3% RMSE reduction", "85.6% under 10% packet loss"]
            },
            {
                "name": "HydroPin - IoT Leak Detection",
                "description": "End-to-end IoT leak detection for irrigation: ESP32 + FastAPI + pressure-subspace detection. 0 false alarms.",
                "technologies": ["ESP32", "FastAPI", "MQTT", "PCA/SVD", "GNN", "Streamlit"],
                "url": "https://github.com/talelas/HydroPin",
                "highlights": ["0 false alarms", "Sub-metre M3 accuracy", "397 automated tests"]
            },
            {
                "name": "HQEmb - Hyperquaternionic Embeddings",
                "description": "Novel multimodal embedding using quaternion algebra. 4 modalities (text, image, audio, logic) coupled via Hamilton product.",
                "technologies": ["PyTorch", "Quaternion Algebra", "Multimodal Learning"],
                "url": "",
                "highlights": ["Lead author", "PyTorch implementation complete", "Paper draft in progress"]
            },
            {
                "name": "Adaptive Risk-Aware Multipath Routing in SDN Networks",
                "description": "Group 13 SDN/traffic-engineering course project (French report): adaptive SDN controller for multipath traffic engineering with integrated DDoS mitigation.",
                "technologies": ["OpenFlow 1.3", "POX", "Python", "Mininet", "Open vSwitch"],
                "url": "https://github.com/houda157/Routage-SDN-adaptatif-multi-chemins",
                "highlights": [
                    "Multipath re-optimization served 26.0 Mbit/s under congestion vs 9.6 shortest-path and 20.5 ECMP (+27%); stability guard cut reroutes 60x (424 to 7/min) with no throughput loss",
                    "Targeted ingress DDoS mitigation kept legitimate throughput at 11.9 Mbit/s during a UDP flood with 0 legitimate hosts blocked",
                    "204 Mininet experiments across 3 topologies (3-path, Abilene, fat-tree k=4), 3 seeds each"
                ]
            },
            {
                "name": "OR Supply Chain -- Hub Location & Multi-Module Optimisation (GL3)",
                "description": "Operations-research model of a rural forest-products supply chain: 6 modules (hub location, order assignment, buffer stock, flows, vehicle routing, pricing) exchanging CSVs, solved weekly with Gurobi.",
                "technologies": ["Gurobi", "Python", "pandas", "networkx", "Streamlit", "Folium"],
                "url": "",
                "highlights": [
                    "Owned M1 hub location: scenario-based stochastic MILP (normal 0.7 / drought 0.3) selected 3 of 5 hubs and assigned 17 producers; led orchestration and integration across the 7-person team",
                    "Weekly M4-M5 feedback loop cut logistics cost 27% (4,612 to 3,371 DT); every kilo traceable module-to-module over 9 tested scenarios"
                ]
            },
            {
                "name": "Generic Sensor-Driven Supervision & Automation Platform (GL3, co-authored)",
                "description": "One configurable core (metamodel + 11 subsystems + 7 extension points) instantiated for agricultural irrigation, a pharmaceutical cleanroom (ISO 14644/EU GMP) and a university building.",
                "technologies": ["LoRaWAN", "OPC UA", "UML", "RBAC"],
                "url": "",
                "highlights": [
                    "Rules engine with lifecycle (draft to active to suspended), priority arbitration and threshold alerting with multi-channel notification and retry/escalation",
                    "Modeled the system in UML (use-case, sequence, state, class, object, package, component diagrams) with configurable RBAC governance and audit trail"
                ]
            },
            {
                "name": "NRW AI & Vision -- Live Gesture-Controlled Lighting",
                "description": "Single-camera hand-controlled lighting with depth, shadows and volumetric fog: neural perception (depth + hand tracking) plus deterministic GPU graphics, targeting 60 FPS.",
                "technologies": ["MediaPipe", "Depth Anything V2", "TensorRT", "GLSL", "Python"],
                "url": "",
                "highlights": [
                    "Rejected a vision-language model (0.4-1.9s latency) for a ~20ms small-model pipeline; benchmarked models under a 16.6ms/frame budget",
                    "Depth-aware screen-space ray marching for shadows; asynchronous latest-frame runtime; 199 automated tests, validated on RTX 4060"
                ]
            }
        ],
        "publications": [
            {
                "title": "Hybrid AI-Hardware Decision Framework for CubeSat Fault Prevention",
                "venue": "ICCAD 2026",
                "date": "2026-03",
                "authors": ["Talel Laarif", "et al."],
                "url": "https://iccad2026.org"
            },
            {
                "title": "PV & Wind Energy Forecasting Framework",
                "venue": "ICCAD 2026 (under review)",
                "date": "2026",
                "authors": ["Talel Laarif", "et al."],
                "url": ""
            },
            {
                "title": "Energy Optimization System for PV Production & Consumption Forecasting",
                "venue": "IEEE PES Challenge 2025",
                "date": "2025",
                "authors": ["Talel Laarif", "Aziz Allouche", "Emna Graja", "Ahmed Jammoussi", "Yassine Kolsi", "Youssef Gargouri"],
                "url": ""
            }
        ],
        "languages": [
            {"language": "Arabic", "proficiency": "Native"},
            {"language": "French", "proficiency": "C1"},
            {"language": "English", "proficiency": "C1"},
            {"language": "German", "proficiency": "B1"}
        ]
    }


def _generate_cover_letter(request: Dict[str, Any], tailored_data: Dict[str, Any]) -> str:
    """Generate a tailored cover letter."""
    
    job = request.get("job", {})
    company = request.get("job", {}).get("company", "your company")
    role = request.get("job", {}).get("title", "Software Engineering Intern")
    
    summary = (request.get('research', {}).get('summary') or '').strip()
    draws = (f"What draws me to {company} is your work in {summary[:200]}. " if summary
             else f"What draws me to {company} is the opportunity to contribute to your team. ")
    techs = ", ".join(request.get('research', {}).get('tech_stack', [])[:5]) or "Python, TypeScript, React, PyTorch and embedded systems"

    return f"""Dear Hiring Team,

I am writing to express my strong interest in the {role} position at {company}. As a Software Engineering student at INSAT (currently in Year 3 of 5, Top 3% Year 1, Top 9% Year 2) with a track record of turning research into production systems, I am excited about the opportunity to contribute to {company}'s engineering team.

My background combines AI/ML research, embedded systems, and telecom optimization - exactly the intersection needed for modern infrastructure challenges. At Orange Tunisie, I led the Smart CapEx project (Orange Summer Challenge 2026 - 1st Prize National), building a multi-objective RAN investment optimizer that processes 100M+ hourly radio records and recommends optimal 4G/5G investments. My research at INSAT on the SISP protocol (Satellite Inter-Service Protocol) resulted in a C++ CubeSat constellation protocol with 94.3% RMSE improvement and 273/273 tests passing.

{draws}My experience with {techs} aligns directly with your tech stack, and I'm eager to apply my background in optimization (Gurobi, MILP), ML (PyTorch, RAG), and embedded systems (STM32, FreeRTOS) to your challenges.

I would welcome the opportunity to discuss how my background in optimization (Gurobi, HiGHS), ML (PyTorch, RAG), and telecom systems can contribute to {company}'s goals. Thank you for your consideration.

Best regards,
Talel Laarif
+216 93 810 188 | talellaarif50@gmail.com
linkedin.com/in/laarif-talel | github.com/talelas"""


def tailor_cv(request: Dict[str, Any]) -> Dict[str, Any]:
    """Main entry point for CV tailoring."""
    try:
        result = _run_opencode_tailoring(_build_tailoring_prompt(request))
    except Exception as e:
        print(f"OpenCode tailoring failed, using fallback: {e}")
        result = _fallback_tailoring(request)

    # Guarantee the identity block: models often omit personal_info, and the
    # frontend must never fall back to demo data for the user's identity.
    pi = dict(result.get("personal_info") or {})
    for key, value in asdict(PersonalInfo()).items():
        if value and not pi.get(key):
            pi[key] = value
    result["personal_info"] = pi

    # Guarantee a company-correct cover letter: generate one whenever the
    # tailored result lacks it (or names the wrong company, e.g. template
    # text), so demo/placeholder letters can never leak into output.
    letter = result.get("cover_letter") or ""
    job_company = str((request.get("job") or {}).get("company", "") or "")
    if letter and job_company and "google" in letter.lower() and "google" not in job_company.lower():
        letter = ""
    if not letter and (request.get("generate_cover_letter") or request.get("job")):
        try:
            result["cover_letter"] = _generate_cover_letter(request, result)
        except Exception:
            pass
    return result


def _fallback_answer(request: Dict[str, Any]) -> str:
    """Template answer from built-in profile data (OpenCode unavailable)."""
    job = request.get("job") or {}
    company = job.get("company") or "your company"
    role = job.get("title") or "this internship"
    data = _fallback_tailoring(request)

    lines = [
        f"I am Talel Laarif, a Software Engineering student at INSAT (currently in Year 3 of 5, "
        f"top 3% in Year 1 and top 9% in Year 2). For the {role} opportunity at {company}, "
        f"I would define myself through three strengths:"
    ]
    points = []
    for e in (data.get("experience") or [])[:2]:
        desc = (e.get("description") or [""])[0]
        points.append(f"{e.get('title', '')} at {e.get('company', '')} — {desc}")
    for p in (data.get("projects") or [])[:2]:
        hl = (p.get("highlights") or [p.get("description", "")])[0]
        points.append(f"{p.get('name', '')} — {hl}")
    for i, pt in enumerate(points[:3], 1):
        lines.append(f"{i}. {pt}")
    skills = data.get("skills") or []
    if skills:
        lines.append("Technically, my stack spans " + "; ".join(
            f"{s.get('category', '')}: {', '.join(s.get('skills', []))}" for s in skills[:3]) + ".")
    lines.append(f"I would welcome the opportunity to bring this background to {company}. Thank you for your consideration.")
    return "\n".join(lines)


def answer_question(request: Dict[str, Any]) -> Dict[str, Any]:
    """Answer a free-form question about Talel for a specific job (OpenCode)."""
    question = (request.get("question") or "").strip()
    if not question:
        return {"success": False, "error": "Question is required", "answer": "", "source": "fallback"}
    job = request.get("job") or {}
    research = request.get("research") or {}
    reqs = job.get("requirements") or []
    if isinstance(reqs, str):
        reqs = [reqs]
    prompt = f"""You are Talel Laarif answering a question for a specific internship application. Write the answer in the first person, as Talel, tailored to this exact job. Use only facts from the attached reference log (PROJECT_REFERENCE_LOG.md) - never invent employers, dates, metrics or roles. Be concise (about 120-220 words unless the question needs a list). Output ONLY the answer text: no JSON, no preamble, no headings unless the question asks for a list.

JOB:
- Title: {job.get('title', '')}
- Company: {job.get('company', '')}
- Location: {job.get('location', '')}
- Description: {(job.get('description') or '')[:2000]}
- Requirements: {', '.join(str(r) for r in reqs)}

COMPANY RESEARCH:
- Summary: {(research.get('summary') or '')[:1500]}
- Tech stack: {', '.join(research.get('tech_stack', []) or [])}

USER CONTEXT:
{request.get('user_context', '') or 'No additional context provided.'}

QUESTION:
{question}
"""
    try:
        out = _run_opencode_with_prompt(
            prompt,
            "Follow the instructions in the attached prompt file exactly and output only the answer text.",
        )
        cleaned = "\n".join(l for l in out.splitlines() if not l.strip().startswith(">")).strip()
        if cleaned:
            return {"success": True, "answer": cleaned, "source": "opencode"}
        raise Exception("Empty OpenCode output")
    except Exception as e:
        print(f"OpenCode QA failed, using fallback: {e}")
        return {"success": True, "answer": _fallback_answer(request), "source": "fallback"}


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        request_json = sys.argv[1]
        request = json.loads(request_json)
        result = tailor_cv(request)
        print(json.dumps(result, indent=2))
    else:
        print("Usage: python tailor.py <request_json>")
