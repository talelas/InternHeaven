import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { 
  Building2, Users, Code, Globe, Lightbulb, 
  Mail, Linkedin, Github, ExternalLink,
  Loader2, AlertCircle, CheckCircle, Sparkles,
  Building, Zap, Database, Server, Cloud, FlaskConical, Target
} from 'lucide-react'
import { cn, formatDate } from '@/lib/utils'
import { api } from '@/lib/api'
import { toast } from 'react-hot-toast'

interface ResearchData {
  company: {
    company: string
    size: string
    sector: string
    tech_stack: string[]
    recent_news: string[]
    funding: string
    locations: string[]
    competitors: string[]
    culture: string
    type: string
  }
  contacts: Array<{
    name: string
    role: string
    email: string
    linkedin: string
    source: string
  }>
  projects: string[]
  tech_stack: string[]
  summary: string
}

interface JobDetails {
  id: string
  title: string
  company: string
  location: string
}

export function ResearchView() {
  const { jobId } = useParams<{ jobId: string }>()
  const navigate = useNavigate()
  const [research, setResearch] = useState<any>(null)
  const [job, setJob] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'company' | 'contacts' | 'projects' | 'tech'>('overview')

  useEffect(() => {
    if (jobId) {
      loadResearch(jobId)
    }
  }, [jobId])

  const loadResearch = async (id: string) => {
    setLoading(true)
    try {
      const saved = sessionStorage.getItem('pendingJob')
      const parsed = saved ? JSON.parse(saved) : null
      const jobData = parsed && (parsed.id === id || !parsed.id)
        ? parsed
        : { id, title: 'Job', company: '', location: '' }
      setJob(jobData)

      const company = jobData.company || ''
      if (!company) {
        toast.error('No company found for this job - add it manually in Add Job, then retry')
        setResearch(null)
        return
      }

      const res = await api.researchCompany(company, JSON.stringify(jobData))
      const normalized = {
        company: {
          company: res?.company?.company || company,
          size: res?.company?.size || '',
          sector: res?.company?.sector || '',
          tech_stack: res?.company?.tech_stack || [],
          recent_news: res?.company?.recent_news || [],
          funding: res?.company?.funding || '',
          locations: res?.company?.locations || [],
          competitors: res?.company?.competitors || [],
          culture: res?.company?.culture || '',
          type: res?.company?.type || '',
        },
        contacts: res?.contacts || [],
        projects: res?.projects || [],
        tech_stack: res?.tech_stack || res?.company?.tech_stack || [],
        summary: res?.summary || '',
      }
      setResearch(normalized)
      try {
        sessionStorage.setItem('researchResult', JSON.stringify({ job: jobData, research: normalized }))
      } catch { /* storage full/unavailable - research still displayed */ }
    } catch (error) {
      console.error('Failed to load research:', error)
      toast.error('Failed to load research data')
    } finally {
      setLoading(false)
    }
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'Sparkles' },
    { id: 'company', label: 'Company', icon: 'Building2' },
    { id: 'contacts', label: 'Contacts', icon: 'Users' },
    { id: 'projects', label: 'Projects', icon: 'FlaskConical' },
    { id: 'tech', label: 'Tech Stack', icon: 'Code' },
    { id: 'contacts', label: 'Contacts', icon: 'Users' }
  ]

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        <p className="text-sm text-gray-500">Researching the company (SerpAPI + web) — this can take a moment...</p>
      </div>
    )
  }

  if (!research) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900">No research data</h3>
        <p className="text-gray-500 mt-2">Research data not available for this job.</p>
      </div>
    )
  }

  const tabsConfig = [
    { id: 'overview', label: 'Overview', icon: Sparkles },
    { id: 'company', label: 'Company', icon: Building2 },
    { id: 'contacts', label: 'Contacts', icon: Users },
    { id: 'projects', label: 'Projects', icon: FlaskConical },
    { id: 'tech', label: 'Tech Stack', icon: Code },
  ]

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="badge badge-primary">{job?.company}</span>
            <span className="badge badge-gray">{job?.location}</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{job?.title}</h1>
          <p className="text-gray-600 mt-1">{job?.company} · {job?.location}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => navigate(`/cv-preview/${jobId}`)} className="btn-primary">
            <span className="w-4 h-4 mr-2">📄</span>
            Generate CV
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-1 overflow-x-auto pb-1" role="tablist">
          {[
            { id: 'overview', label: 'Overview', icon: Sparkles },
            { id: 'company', label: 'Company', icon: Building2 },
            { id: 'contacts', label: 'Contacts', icon: Users },
            { id: 'projects', label: 'Projects', icon: FlaskConical },
            { id: 'tech', label: 'Tech Stack', icon: Code },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id 
                  ? 'border-primary-600 text-primary-600' 
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
              role="tab"
              aria-selected={activeTab === tab.id}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary-600" />
              Executive Summary
            </h3>
            <p className="text-gray-700 leading-relaxed whitespace-pre-line">{research.summary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card p-4">
              <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <Target className="w-5 h-5 text-primary-600" />
                Key Metrics
              </h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Company Size</span>
                  <span className="font-medium">{research.company.size}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Sector</span>
                  <span className="font-medium">{research.company.sector}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Type</span>
                  <span className="font-medium">{research.company.type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Funding</span>
                  <span className="font-medium">{research.company.funding}</span>
                </div>
              </div>
            </div>

            <div className="card p-4">
              <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <Zap className="w-5 h-5 text-purple-600" />
                Tech Stack ({research.tech_stack.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                {research.tech_stack.slice(0, 12).map((tech: string) => (
                  <span key={tech} className="badge badge-primary">{tech}</span>
                ))}
              </div>
            </div>

            <div className="card p-4">
              <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <Building className="w-5 h-5 text-blue-600" />
                Locations
              </h4>
              <div className="flex flex-wrap gap-2">
                {research.company.locations.map((loc: string) => (
                  <span key={loc} className="badge badge-gray">{loc}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'company' && (
        <div className="space-y-6">
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary-600" />
              Company Profile
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">Overview</h4>
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-gray-600">Company</dt>
                    <dd className="font-medium">{research.company.company}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-600">Size</dt>
                    <dd className="font-medium">{research.company.size}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-600">Sector</dt>
                    <dd className="font-medium">{research.company.sector}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-600">Type</dt>
                    <dd className="font-medium">{research.company.type}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-600">Funding</dt>
                    <dd className="font-medium">{research.company.funding}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-600">Culture</dt>
                    <dd className="font-medium">{research.company.culture}</dd>
                  </div>
                </dl>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">Recent News</h4>
                <ul className="space-y-2">
                  {research.company.recent_news.map((news: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                      <span className="w-2 h-2 rounded-full bg-primary-600 mt-1.5 flex-shrink-0" />
                      <span>{news}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="card p-4">
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Zap className="w-5 h-5 text-purple-600" />
              Tech Stack ({job?.company} uses {research.tech_stack.length} technologies)
            </h4>
            <div className="flex flex-wrap gap-2">
              {research.tech_stack.map((tech: string) => (
                <span key={tech} className="badge badge-primary">{tech}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'contacts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-primary-600" />
              Key Contacts ({research.contacts.length})
            </h3>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {research.contacts.map((contact: any, i: number) => (
              <div key={i} className="card p-4 card-hover">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-semibold text-gray-900">{contact.name}</h4>
                    <p className="text-sm text-gray-600">{contact.role}</p>
                    <p className="text-xs text-gray-500 mt-1">{contact.source}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {contact.email && (
                      <a href={`mailto:${contact.email}`} className="text-primary-600 hover:underline text-sm">
                        <Mail className="w-4 h-4 mr-1" />
                        {contact.email}
                      </a>
                    )}
                    {contact.linkedin && (
                      <a href={contact.linkedin} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline text-sm">
                        <Linkedin className="w-4 h-4 mr-1" />
                        LinkedIn
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'projects' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-primary-600" />
              Key Projects ({research.projects.length})
            </h3>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {research.projects.map((project: string, i: number) => (
              <div key={i} className="card p-4 card-hover">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900">{project}</h4>
                    <p className="text-sm text-gray-600 mt-1">Key project at {job?.company} - relevant for demonstrating technical depth</p>
                  </div>
                  <ExternalLink className="w-5 h-5 text-gray-400 hover:text-primary-600" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'tech' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Code className="w-5 h-5 text-primary-600" />
              Tech Stack Analysis
            </h3>
          </div>
          <div className="card p-4">
            <h4 className="font-semibold text-gray-900 mb-3">Core Technologies ({research.tech_stack.length})</h4>
            <div className="flex flex-wrap gap-2">
              {research.tech_stack.map((tech: string) => (
                <span key={tech} className="badge badge-primary">{tech}</span>
              ))}
            </div>
          </div>
          
          <div className="card p-4">
            <h4 className="font-semibold text-gray-900 mb-3">Relevant for Your Profile</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h5 className="font-medium text-gray-900 mb-2">Your Matching Skills</h5>
                <div className="flex flex-wrap gap-2">
                  {['Python', 'TypeScript', 'React', 'Go', 'Python', 'Docker', 'Kubernetes', 'PostgreSQL'].map((skill) => (
                    <span key={skill} className="badge badge-success">{skill}</span>
                  ))}
                </div>
              </div>
              <div>
                <h5 className="font-medium text-gray-900 mb-2">Skills to Highlight</h5>
                <div className="flex flex-wrap gap-2">
                  {['Gurobi', 'MILP', 'Kubernetes', 'PyTorch', 'RAG', 'LLMs', 'Distributed Systems'].map((skill) => (
                    <span key={skill} className="badge badge-warning">{skill}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 lg:hidden">
        <div className="flex gap-2">
          <button className="flex-1 btn-primary">
            Generate CV
          </button>
          <button className="px-4 py-2 btn-secondary">
            Save Research
          </button>
        </div>
      </div>
    </div>
  )
}

export default ResearchView
