import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { 
  Download, Loader2, Eye, Edit3, CheckCircle, 
  FileText, Mail, Share2, RotateCcw, AlertCircle
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { api } from '@/lib/api'
import { notify } from '@/lib/notify'
import { toast } from 'react-hot-toast'

interface TailoredCV {
  personal_info: {
    name: string
    email: string
    phone: string
    location: string
    linkedin: string
    github: string
  }
  summary: string
  skills: Array<{ category: string; skills: string[] }>
  experience: Array<{
    title: string
    company: string
    location: string
    start_date: string
    end_date: string
    description: string[]
    technologies: string[]
  }>
  education: Array<{
    degree: string
    institution: string
    location: string
    graduation_date: string
    details: string
  }>
  projects: Array<{
    name: string
    description: string
    technologies: string[]
    url: string
    highlights: string[]
  }>
  publications: Array<{
    title: string
    venue: string
    date: string
    authors: string[]
    url: string
  }>
  languages: Array<{ language: string; proficiency: string }>
  cover_letter?: string
}

export function CVPreview() {
  const { jobId } = useParams<{ jobId: string }>()
  const navigate = useNavigate()
  const [cv, setCv] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [pdfGenerating, setPdfGenerating] = useState(false)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [showCoverLetter, setShowCoverLetter] = useState(false)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    if (jobId) {
      loadCV(jobId)
    }
  }, [jobId])

  const loadCV = async (id: string) => {
    setLoading(true)
    try {
      // Mock CV data - replace with actual API call
      const mockCV = {
        personal_info: {
          name: "Talel Laarif",
          email: "talellaarif50@gmail.com",
          phone: "+216 93 810 188",
          location: "Tunis, Tunisia",
          linkedin: "linkedin.com/in/laarif-talel",
          github: "github.com/talelas"
        },
        summary: "Software engineering student at INSAT (Top 3% Year 1, Top 9% Year 2) with expertise in AI/ML, embedded systems, and telecom optimization. Led Smart CapEx project at Orange Tunisie (1st prize OSC 2026). Published at ICCAD 2026. Seeking Software Engineering Intern role to apply optimization (Gurobi, MILP), ML (PyTorch, RAG), and embedded systems (STM32, FreeRTOS) expertise.",
        skills: [
          { category: "Programming Languages", skills: ["Python", "TypeScript", "C++", "Rust", "JavaScript", "SQL"] },
          { category: "Frameworks & Libraries", skills: ["React", "React Native", "Node.js", "FastAPI", "PyTorch", "scikit-learn"] },
          { category: "Cloud & DevOps", skills: ["Docker", "Kubernetes", "AWS", "GCP", "Git", "GitHub Actions", "Linux"] },
          { category: "AI/ML", skills: ["PyTorch", "TensorFlow", "Transformers", "RAG", "LLMs", "Time Series Forecasting"] },
          { category: "Embedded & Systems", skills: ["STM32", "FreeRTOS", "C/C++", "FPGA", "Linux", "Docker"] },
          { category: "Data & Optimization", skills: ["Gurobi", "MILP", "Linear Programming", "Optimization", "PostgreSQL", "Redis"] }
        ],
        experience: [
          {
            title: "Project/Team Lead - Smart CapEx",
            company: "Orange Tunisie / OX4Labs",
            location: "Tunis, Tunisia",
            start_date: "2026-06",
            end_date: "Present",
            description: [
              "Led business-needs discovery and project scoping for Smart CapEx platform (Orange Summer Challenge 2026 - 1st Prize)",
              "Built multi-objective RAN investment optimizer (coverage, capacity, congestion, financial return)",
              "Processed 100M+ hourly radio records, built reproducible data pipelines with quality control",
              "Formulated radio propagation, decongestion, QoS, and revenue models"
            ],
            technologies: ["Python", "Gurobi", "PostgreSQL", "React", "TypeScript", "Docker", "HiGHS"]
          },
          {
            title: "Research Engineer - SISP Protocol",
            company: "INSAT / Team Ceres (AESH 2026)",
            location: "Tunis, Tunisia",
            start_date: "2025-01",
            end_date: "Present",
            description: [
              "Designed C++ state machine for CubeSat inter-satellite protocol (SISP)",
              "Implemented Hankel-SVD anomaly detection and Kalman correction fusion",
              "Achieved 94.3% RMSE reduction, 85.6% improvement under 10% packet loss"
            ],
            technologies: ["C++", "Python", "Kalman Filter", "SVD", "Dijkstra", "Mininet", "Gurobi"]
          }
        ],
        education: [
          {
            degree: "Engineering Degree - Software Engineering & Information Systems",
            institution: "INSAT - University of Carthage",
            location: "Tunis, Tunisia",
            graduation_date: "2024 - Present",
            details: "Top 3% Year 1, Top 9% Year 2. Currently in Year 3 of 5 (GL3). Algorithms, OS, OOP, Databases, Distributed Systems, ML & Data Science, Electronics & Embedded. Key coursework: operations research, systems modelling, logic, algorithm complexity, protocol engineering, applied optimisation, data analysis, logic programming, advanced algorithms, co-design, Web APIs, non-relational databases."
          }
        ],
        projects: [
          {
            name: "SISP - Satellite Inter-Service Protocol",
            description: "Autonomous CubeSat constellation protocol: sensor correction, relay, sensor borrowing. 273/273 C++ tests passing, 94.3% RMSE improvement.",
            technologies: ["C++", "Python", "Kalman Filter", "SVD", "Mininet", "Dijkstra", "Gurobi"],
            url: "https://github.com/talelas/SISP",
            highlights: ["273/273 tests pass", "94.3% RMSE reduction", "85.6% under 10% packet loss"]
          },
          {
            name: "HydroPin - IoT Leak Detection",
            description: "End-to-end IoT leak detection for irrigation: ESP32 + FastAPI + pressure-subspace detection. 0 false alarms.",
            technologies: ["ESP32", "FastAPI", "MQTT", "PCA/SVD", "GNN", "Streamlit"],
            url: "https://github.com/talelas/HydroPin",
            highlights: ["0 false alarms", "Sub-metre M3 accuracy", "397 automated tests"]
          },
          {
            name: "HQEmb - Hyperquaternionic Embeddings",
            description: "Novel multimodal embedding using quaternion algebra. 4 modalities (text, image, audio, logic) coupled via Hamilton product.",
            technologies: ["PyTorch", "Quaternion Algebra", "Multimodal Learning"],
            url: "",
            highlights: ["Lead author", "PyTorch implementation complete", "Paper draft in progress"]
          },
          {
            name: "Adaptive Risk-Aware Multipath Routing in SDN Networks",
            description: "Group 13 SDN/traffic-engineering course project (French report): adaptive SDN controller for multipath traffic engineering with integrated DDoS mitigation.",
            technologies: ["OpenFlow 1.3", "POX", "Python", "Mininet", "Open vSwitch"],
            url: "https://github.com/houda157/Routage-SDN-adaptatif-multi-chemins",
            highlights: ["Multipath re-optimization served 26.0 Mbit/s under congestion vs 9.6 shortest-path and 20.5 ECMP (+27%); stability guard cut reroutes 60x (424 to 7/min) with no throughput loss", "Targeted ingress DDoS mitigation kept legitimate throughput at 11.9 Mbit/s during a UDP flood with 0 legitimate hosts blocked", "204 Mininet experiments across 3 topologies (3-path, Abilene, fat-tree k=4), 3 seeds each"]
          },
          {
            name: "OR Supply Chain -- Hub Location & Multi-Module Optimisation (GL3)",
            description: "Operations-research model of a rural forest-products supply chain: 6 modules (hub location, order assignment, buffer stock, flows, vehicle routing, pricing) exchanging CSVs, solved weekly with Gurobi.",
            technologies: ["Gurobi", "Python", "pandas", "networkx", "Streamlit", "Folium"],
            url: "",
            highlights: ["Owned M1 hub location: scenario-based stochastic MILP (normal 0.7 / drought 0.3) selected 3 of 5 hubs and assigned 17 producers; led orchestration and integration across the 7-person team", "Weekly M4-M5 feedback loop cut logistics cost 27% (4,612 to 3,371 DT); every kilo traceable module-to-module over 9 tested scenarios"]
          },
          {
            name: "Generic Sensor-Driven Supervision & Automation Platform (GL3, co-authored)",
            description: "One configurable core (metamodel + 11 subsystems + 7 extension points) instantiated for agricultural irrigation, a pharmaceutical cleanroom (ISO 14644/EU GMP) and a university building.",
            technologies: ["LoRaWAN", "OPC UA", "UML", "RBAC"],
            url: "",
            highlights: ["Rules engine with lifecycle (draft to active to suspended), priority arbitration and threshold alerting with multi-channel notification and retry/escalation", "Modeled the system in UML (use-case, sequence, state, class, object, package, component diagrams) with configurable RBAC governance and audit trail"]
          },
          {
            name: "NRW AI & Vision -- Live Gesture-Controlled Lighting",
            description: "Single-camera hand-controlled lighting with depth, shadows and volumetric fog: neural perception (depth + hand tracking) plus deterministic GPU graphics, targeting 60 FPS.",
            technologies: ["MediaPipe", "Depth Anything V2", "TensorRT", "GLSL", "Python"],
            url: "",
            highlights: ["Rejected a vision-language model (0.4-1.9s latency) for a ~20ms small-model pipeline; benchmarked models under a 16.6ms/frame budget", "Depth-aware screen-space ray marching for shadows; asynchronous latest-frame runtime; 199 automated tests, validated on RTX 4060"]
          }
        ],
        publications: [
          {
            title: "Hybrid AI-Hardware Decision Framework for CubeSat Fault Prevention",
            venue: "ICCAD 2026",
            date: "2026-03",
            authors: ["Talel Laarif", "..."],
            url: "https://iccad2026.org"
          },
          {
            title: "PV & Wind Energy Forecasting Framework",
            venue: "ICCAD 2026 (under review)",
            date: "2026",
            authors: ["Talel Laarif", "..."],
            url: ""
          }
        ],
        languages: [
          { language: "Arabic", proficiency: "Native" },
          { language: "French", proficiency: "C1" },
          { language: "English", proficiency: "C1" },
          { language: "German", proficiency: "B1" }
        ],
        cover_letter: "Dear Hiring Team,\n\nI am writing to express my strong interest in this opportunity. As a Software Engineering student at INSAT (currently in Year 3 of 5, top 3% in Year 1 and top 9% in Year 2) with a track record of turning research into production systems, I am excited about the opportunity to contribute to your engineering team.\n\nMy background combines AI/ML research, embedded systems, and telecom optimization. At Orange Tunisie, I led the Smart CapEx project (Orange Summer Challenge 2026 - 1st Prize National), building a multi-objective RAN investment optimizer that processes 100M+ hourly radio records and recommends optimal 4G/5G investments. My research at INSAT on the SISP protocol resulted in a C++ CubeSat constellation protocol with 94.3% RMSE improvement and 273/273 tests passing.\n\nWhat draws me to your company is the opportunity to apply my background in optimization (Gurobi, MILP), ML (PyTorch, RAG), and embedded systems (STM32, FreeRTOS) to your challenges.\n\nI would welcome the opportunity to discuss how my background can contribute to your goals. Thank you for your consideration.\n\nBest regards,\nTalel Laarif\n+216 93 810 188 | talellaarif50@gmail.com\nlinkedin.com/in/laarif-talel | github.com/talelas"
      }
      
      // Real flow: tailor the CV for the job saved by JobInput/ResearchView.
      // Fall back to the demo CV when no job context exists (direct visit).
      let tailored: any = null
      try {
        const pending = sessionStorage.getItem('pendingJob')
        const job = pending ? JSON.parse(pending) : null
        if (job && (job.id === id || !job.id)) {
          const researchRaw = sessionStorage.getItem('researchResult')
          const research = researchRaw ? (JSON.parse(researchRaw).research || {}) : {}
          tailored = await api.tailorCv({
            job,
            research,
            user_context: job.user_context || '',
            language: 'en',
            generate_cover_letter: false,
          })
        }
      } catch (e) {
        console.error('Tailoring failed, using demo CV:', e)
      }
      setCv(tailored?.personal_info ? tailored : { ...mockCV, ...(tailored || {}) })
    } catch (error) {
      console.error('Failed to load CV:', error)
      toast.error('Failed to load CV')
    } finally {
      setLoading(false)
    }
  }

  const generatePDF = async () => {
    if (!cv) return
    setPdfGenerating(true)
    try {
      const cvData = JSON.stringify(cv)
      const result = await api.generatePdf({
        cv_data: cvData,
        cover_letter: cv.cover_letter,
        output_path: `C:\\Users\\HP\\cv_applications\\pipeline\\app\\output\\CV_Talel_Laarif_${new Date().toISOString().split('T')[0]}.pdf`
      })
      setPdfUrl(result)
      toast.success('PDF generated successfully!')
      void notify('PDF generated', 'Your CV PDF is ready to download.')
    } catch (error) {
      console.error('PDF generation failed:', error)
      toast.error('Failed to generate PDF')
    } finally {
      setPdfGenerating(false)
    }
  }

  const generateCoverLetter = async () => {
    if (!cv) return
    setGenerating(true)
    try {
      const pending = (() => { try { return JSON.parse(sessionStorage.getItem('pendingJob') || 'null') } catch { return null } })()
      const researchRaw = (() => { try { return JSON.parse(sessionStorage.getItem('researchResult') || 'null')?.research } catch { return null } })()
      const result = await api.tailorCv({
        job: pending || { title: 'Software Engineering Intern', company: 'your company', location: '' },
        research: researchRaw || {},
        user_context: pending?.user_context || '',
        language: 'en',
        generate_cover_letter: true
      })
      // Update CV with cover letter
      setCv((prev: any) => ({ ...prev, cover_letter: result.cover_letter }))
      toast.success('Cover letter generated!')
    } catch (error) {
      toast.error('Failed to generate cover letter')
    } finally {
      setGenerating(false)
    }
  }

  const handleDownload = () => {
    if (pdfUrl) {
      const a = document.createElement('a')
      a.href = pdfUrl
      a.download = `CV_Talel_Laarif_${new Date().toISOString().split('T')[0]}.pdf`
      a.click()
      toast.success('Download started!')
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-200px)] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        <p className="text-sm text-gray-500">Preparing your tailored CV — OpenCode tailoring against your reference log can take a minute...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">CV Preview</h1>
          <p className="text-gray-600 mt-1">Review and download your tailored CV</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => navigate(`/research/${jobId}`)} className="btn-secondary">
            ← Back to Research
          </button>
          <button 
            onClick={generatePDF} 
            disabled={pdfGenerating}
            className="btn-primary"
          >
            {pdfGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Generating...
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                Generate PDF
              </>
            )}
          </button>
          <button 
            onClick={generateCoverLetter} 
            disabled={generating}
            className="btn-secondary"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Generating...
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 mr-2" />
                Cover Letter
              </>
            )}
          </button>
        </div>
      </div>

      {/* CV Preview */}
      <div className="bg-white shadow-xl rounded-xl overflow-hidden max-w-3xl mx-auto">
        {/* Toolbar */}
        <div className="bg-gray-50 border-b border-gray-200 px-6 py-3 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-gray-700">Talel Laarif — Software Engineering Intern</span>
            <span className="px-2 py-1 text-xs bg-primary-100 text-primary-700 rounded-full">ATS Optimized</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleDownload} className="btn-secondary text-sm">
              <Download className="w-4 h-4 mr-1" />
              Download PDF
            </button>
            <button 
              onClick={() => setShowCoverLetter(!showCoverLetter)}
              className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                showCoverLetter ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {showCoverLetter ? 'Hide' : 'Show'} Cover Letter
            </button>
          </div>
        </div>

        {/* CV Content */}
        <div className="max-w-2xl mx-auto p-8 pb-16">
          {/* Header */}
          <div className="mb-8 pb-6 border-b border-gray-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Talel Laarif</h1>
                <p className="text-gray-600 mt-1">Software Engineering Student • INSAT</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
                <span className="flex items-center gap-1">📧 talellaarif50@gmail.com</span>
                <span className="flex items-center gap-1">📱 +216 93 810 188</span>
                <span className="flex items-center gap-1">📍 Tunis, Tunisia</span>
                <span className="flex items-center gap-1">🔗 linkedin.com/in/laarif-talel</span>
                <span className="flex items-center gap-1">💻 github.com/talelas</span>
              </div>
            </div>

            {/* Summary */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-2 border-b border-gray-200 pb-2">Summary</h2>
              <p className="text-gray-700 leading-relaxed">{cv?.summary}</p>
            </div>

            {/* Skills */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 border-b border-gray-200 pb-2">Technical Skills</h2>
              <div className="space-y-3">
                {cv?.skills?.map((cat: any, i: number) => (
                  <div key={i}>
                    <p className="font-medium text-gray-900 mb-1">{cat.category}</p>
                    <div className="flex flex-wrap gap-2">
                      {cat.skills.map((skill: string, j: number) => (
                        <span key={j} className="px-2 py-1 bg-primary-50 text-primary-700 text-xs rounded-full">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Experience */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 border-b border-gray-200 pb-2">Experience</h2>
              <div className="space-y-6">
                {cv?.experience?.map((exp: any, i: number) => (
                  <div key={i} className="pb-6 last:pb-0 border-b border-gray-100 last:border-0">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-2">
                      <div>
                        <h3 className="font-semibold text-gray-900">{exp.title}</h3>
                        <p className="text-gray-600">{exp.company} • {exp.location}</p>
                      </div>
                      <span className="text-sm text-gray-500 whitespace-nowrap">
                        {exp.start_date} — {exp.end_date || 'Present'}
                      </span>
                    </div>
                    <ul className="list-disc list-inside text-gray-700 space-y-1 ml-4">
                      {exp.description.map((desc: string, j: number) => (
                        <li key={j} className="text-sm">{desc}</li>
                      ))}
                    </ul>
                    {exp.technologies.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {exp.technologies.map((tech: string, j: number) => (
                          <span key={j} className="px-2 py-0.5 bg-primary-50 text-primary-700 text-xs rounded">{tech}</span>
                        ))}
                      </div>
                    )}
                </div>
              ))}
            </div>

            {/* Education */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 border-b border-gray-200 pb-2">Education</h2>
              <div className="space-y-3">
                {cv?.education?.map((edu: any, i: number) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 p-4 bg-gray-50 rounded-lg">
                    <div>
                      <h3 className="font-semibold text-gray-900">{edu.degree}</h3>
                      <p className="text-gray-600">{edu.institution} • {edu.location}</p>
                      {edu.details && <p className="text-sm text-gray-500 mt-1">{edu.details}</p>}
                    </div>
                    <span className="text-sm text-gray-500 whitespace-nowrap">{edu.graduation_date}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Projects */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 border-b border-gray-200 pb-2">Key Projects</h2>
              <div className="space-y-4">
                {cv?.projects?.map((proj: any, i: number) => (
                  <div key={i} className="p-4 bg-gray-50 rounded-lg border border-gray-200 hover:border-primary-200 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900">{proj.name}</h3>
                        <p className="text-gray-600 text-sm mt-1">{proj.description}</p>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {proj.technologies.map((tech: string, j: number) => (
                            <span key={j} className="px-2 py-0.5 bg-primary-100 text-primary-700 text-xs rounded">{tech}</span>
                          ))}
                        </div>
                        {proj.highlights && proj.highlights.length > 0 && (
                          <ul className="list-disc list-inside text-xs text-gray-600 mt-2 space-y-1">
                            {proj.highlights.map((h: string, j: number) => (
                              <li key={j}>{h}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                      {proj.url && (
                        <a href={proj.url} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline text-sm flex-shrink-0">
                          View Project
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Publications */}
            {cv?.publications?.length && (
              <div className="mb-8">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 border-b border-gray-200 pb-2">Publications</h2>
                <div className="space-y-3">
                  {cv.publications.map((pub: any, i: number) => (
                    <div key={i} className="p-3 bg-gray-50 rounded-lg">
                      <p className="font-medium text-gray-900">"{pub.title}"</p>
                      <p className="text-sm text-gray-600">{pub.venue} • {pub.date}</p>
                      <p className="text-xs text-gray-500 mt-1">Authors: {pub.authors.join(', ')}</p>
                      {pub.url && (
                        <a href={pub.url} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline text-sm mt-1 inline-block">
                          View Publication
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Languages */}
            <div className="border-t border-gray-200 pt-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Languages</h2>
              <div className="flex flex-wrap gap-3">
                {cv?.languages?.map((lang: any, i: number) => (
                  <span key={i} className="px-3 py-1 bg-gray-100 rounded-full text-sm text-gray-700">
                    {lang.language}: {lang.proficiency}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Cover Letter */}
        {showCoverLetter && cv?.cover_letter && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                <h2 className="text-xl font-semibold">Cover Letter</h2>
                <button onClick={() => setShowCoverLetter(false)} className="p-2 rounded hover:bg-gray-100">
                  ✕
                </button>
              </div>
              <div className="p-6 max-h-[60vh] overflow-y-auto whitespace-pre-wrap text-gray-800 leading-relaxed">
                {cv.cover_letter}
              </div>
              <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
                <button className="btn-secondary" onClick={() => setShowCoverLetter(false)}>Close</button>
                <button className="btn-secondary" onClick={async () => {
                  try {
                    const url = await api.generateCoverLetterPdf(cv.cover_letter!)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = `Cover_Letter_${new Date().toISOString().split('T')[0]}.pdf`
                    a.click()
                    toast.success('Cover letter PDF downloaded!')
                  } catch (err: any) {
                    toast.error(err?.message || 'Failed to generate cover letter PDF')
                  }
                }}>Download PDF</button>
                <button className="btn-primary" onClick={() => navigator.clipboard.writeText(cv.cover_letter!)}>Copy</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
    </div>
  )
}

export default CVPreview