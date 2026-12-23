import React, { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Link, Plus, Loader2, Globe, Edit3, Trash2, CheckCircle, AlertCircle, Sparkles } from 'lucide-react'
import { cn, formatDate } from '@/lib/utils'
import { api } from '@/lib/api'
import { notify } from '@/lib/notify'
import { toast } from 'react-hot-toast'

interface JobInput {
  url: string
  title: string
  company: string
  location: string
  description: string
  requirements: string
  application_url: string
  source: string
}

interface JobDetails {
  id: string
  url: string
  title: string
  company: string
  location: string
  description: string
  requirements: string[]
  application_url: string
  posted_date: string
  source: string
}

function normalizePastedUrl(value: string): string {
  const m = value.match(/https?:\/\/[^\s]+/g)
  if (!m) return value
  let u = m[0].replace(/[.,;:]+$/, '')
  const idx = u.slice(8).search(/https?:\/\//)
  if (idx >= 0) u = u.slice(0, idx + 8)
  return u
}

function cleanUrlToken(u: string): string {
  let s = u.replace(/[.,;:]+$/, '')
  const idx = s.slice(8).search(/https?:\/\//)
  if (idx >= 0) s = s.slice(0, idx + 8)
  return s
}

interface ParsedManualPosting {
  title: string
  company: string
  location: string
  url: string
  source: string
  requirements: string[]
}

function parseManualPosting(raw: string): ParsedManualPosting {
  const text = raw || ''
  const lines = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)

  const urls = (text.match(/https?:\/\/[^\s<>"')]+/g) || []).map(cleanUrlToken)
  const url = urls.find((u) => /apply|career|job|posting|position/i.test(u)) || urls[0] || ''

  let source = 'Manual'
  if (/linkedin\.com/i.test(url)) source = 'LinkedIn'
  else if (/indeed\.com/i.test(url)) source = 'Indeed'
  else if (/welcometothejungle|wttj/i.test(url)) source = 'Welcome to the Jungle'
  else if (/glassdoor/i.test(url)) source = 'Glassdoor'

  let title = ''
  const labeledTitle =
    text.match(/(?:job\s*)?title\s*[:\-]\s*([^\n]{3,90})/i) ||
    text.match(/(?:position|role|poste|intitulé(?:\s+du\s+poste)?|titre(?:\s+du\s+poste)?)\s*[:\-]\s*([^\n]{3,90})/i)
  if (labeledTitle) title = labeledTitle[1]
  if (!title) {
    const m = text.match(/(?:hiring|looking for|seeking|recruiting|recrute|recherche)(?:\s+for)?\s+(?:a|an|the|un|une)?\s*([^\n.,:;]{3,90})/i)
    if (m) title = m[1].split(/\s+(?:at|with|to join|to work|to be|chez|pour)\s+/i)[0]
  }
  if (!title) {
    const cand = lines.slice(0, 14).find(
      (l) =>
        /(intern|stage|alternance|software|developer|engineer|data|frontend|backend|full.?stack|devops|analyst|scientist|optimisation|optimization)/i.test(l) &&
        !l.includes('@') && !l.includes('http') &&
        !/^(objet|subject|to|à|cc|de|from|destinataire)\s*:/i.test(l),
    )
    if (cand) title = cand
  }
  title = title.replace(/^[-*•\s]+/, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '').slice(0, 90)

  let company = ''
  const labeledCo = text.match(/(?:company|employer|organization|organisation)\s*[:\-]\s*([^\n]{2,70})/i)
  if (labeledCo) company = labeledCo[1].split(/,|\s-\s/)[0].trim()
  if (!company) {
    const m = text.slice(0, 3000).match(/\bat\s+([A-ZÀ-Ÿ][A-Za-z0-9À-ÿ&.'’ -]{1,50}?)(?:\s+(?:is hiring|recruits|seeks)|\.|,|\n|$)/)
    if (m) company = m[1].trim()
  }
  if (!company) {
    const m = text.match(/([A-ZÀ-Ÿ][A-Za-z0-9À-ÿ&.'’ -]{1,50}?)\s+is hiring/i)
    if (m) company = m[1].trim()
  }
  if (!company) {
    const root = url.replace(/^https?:\/\//, '').split('/')[0].split('.')[0] || ''
    if (root && !/^(gmail|yahoo|outlook|hotmail|proton|icloud)$/i.test(root)) {
      company = root.charAt(0).toUpperCase() + root.slice(1)
    }
  }

  let location = ''
  const labeledLoc = text.match(/(?:location|based in|work location|lieu)\s*[:\-]\s*([^\n]{2,60})/i)
  if (labeledLoc) location = labeledLoc[1].trim().slice(0, 60)
  if (!location) {
    const known = ['Tunis, Tunisia', 'Hybrid', 'Remote', 'Télétravail', 'Tunis', 'Paris, France', 'Paris', 'France', 'Tunisia']
    let best: string | null = null
    let bestIdx = Infinity
    for (const k of known) {
      const i = text.toLowerCase().indexOf(k.toLowerCase())
      if (i >= 0 && i < bestIdx) { best = k; bestIdx = i }
    }
    if (best) location = best
  }

  // Requirements: bullet lines under a requirements-style heading if present,
  // otherwise the first bullet lines in the text.
  const requirements: string[] = []
  const headingIdx = lines.findIndex((l) => /requirement|qualification|what you.ll bring|skills needed|profil recherch|compétences requises|must have/i.test(l))
  const bulletRe = /^[-*•✓✔▪·]\s*(.+)$/
  const collect = (from: number) => {
    for (let i = from; i < lines.length && requirements.length < 10; i++) {
      const l = lines[i]
      if (i > from && /^(about|what we offer|benefits|avantages|how to apply|pour postuler|the role|le poste)\b/i.test(l)) break
      const m = l.match(bulletRe)
      if (m) requirements.push(m[1].trim())
    }
  }
  if (headingIdx >= 0) collect(headingIdx + 1)
  if (!requirements.length) collect(0)

  return { title, company, location, url, source, requirements }
}

export function JobInput() {
  const navigate = useNavigate()
  const [inputMode, setInputMode] = useState<'url' | 'manual'>('url')
  const [url, setUrl] = useState('')
  const pasteHandledRef = useRef(false)
  const [jobData, setJobData] = useState<Partial<JobInput>>({
    title: '',
    company: '',
    location: '',
    description: '',
    requirements: '',
    application_url: '',
    source: 'Manual'
  })
  const [fetching, setFetching] = useState(false)
  const [fetchedJob, setFetchedJob] = useState<JobDetails | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [skipResearch, setSkipResearch] = useState<boolean>(() => {
    try { return localStorage.getItem('cvp_skip_research') === '1' } catch { return false }
  })
  const [userContext, setUserContext] = useState('')
  const [pasteText, setPasteText] = useState('')

  const analyzePasteText = (raw?: string) => {
    const text = (raw ?? pasteText).trim()
    if (text.length < 10) {
      toast.error('Paste a job posting first')
      return
    }
    const p = parseManualPosting(text)
    const filled: string[] = []
    const next = { ...jobData }
    if (p.title) { next.title = p.title; filled.push('title') }
    if (p.company) { next.company = p.company; filled.push('company') }
    if (p.location) { next.location = p.location; filled.push('location') }
    if (p.url) { next.application_url = p.url; filled.push('application URL') }
    if (p.source !== 'Manual') { next.source = p.source; filled.push('source') }
    next.description = text
    filled.push('description')
    if (p.requirements.length) {
      next.requirements = p.requirements.join('\n')
      filled.push(`requirements (${p.requirements.length})`)
    }
    setJobData(next)
    if (filled.length) toast.success(`Auto-filled: ${filled.join(', ')}`)
    else toast.error('No title/company found in pasted text — fill the fields manually')
  }

  const handleFetch = async () => {
    if (!url.trim()) {
      toast.error('Please enter a job URL')
      return
    }

    setFetching(true)
    try {
      const cleanUrl = normalizePastedUrl(url.trim())
      const response = await api.fetchJob(cleanUrl)
      if (response?.fetch_error) {
        toast.error(`Fetch failed: ${response.fetch_error} — switched to manual entry`)
        setInputMode('manual')
        setUrl(cleanUrl)
        return
      }
      try { sessionStorage.setItem('pendingJob', JSON.stringify(response)) } catch { /* ignore */ }
      setFetchedJob(response)
      setShowPreview(true)
      toast.success('Job details fetched successfully!')
      void notify('Job fetched', `${response?.title ?? 'Job'}${response?.company ? ` at ${response.company}` : ''}`)
    } catch (error) {
      toast.error('Failed to fetch job details. Try manual entry.')
      console.error(error)
    } finally {
      setFetching(false)
    }
  }

  const handleSave = async () => {
    const jobToSave = fetchedJob || {
      id: crypto.randomUUID(),
      url: url || '',
      title: jobData.title,
      company: jobData.company,
      location: jobData.location,
      description: jobData.description,
      requirements: jobData.requirements?.split('\n').filter(Boolean) || [],
      application_url: jobData.application_url || url,
      posted_date: new Date().toISOString().split('T')[0],
      source: jobData.source || 'Manual'
    }

    try {
      setSaving(true)
      const jobJson = JSON.stringify({
        ...jobToSave,
        user_context: userContext
      })
      
      // Save to tracker (same id used for research/CV pages below)
      const appId = fetchedJob?.id || crypto.randomUUID()
      const saveResult = await api.saveApplication({
        id: appId,
        date_applied: new Date().toISOString().split('T')[0],
        company: fetchedJob?.company || jobData.company,
        role: fetchedJob?.title || jobData.title,
        location: fetchedJob?.location || jobData.location,
        url: url,
        status: 'Draft',
        cv_path: '',
        tech_stack: '',
        response: ''
      })

      if (saveResult?.success === false) {
        throw new Error(saveResult.error || 'Failed to save application')
      }

      const researchId = appId
      try {
        sessionStorage.setItem('pendingJob', JSON.stringify({ ...jobToSave, id: researchId, user_context: userContext }))
      } catch { /* ignore */ }
      if (skipResearch) {
        toast.success('Application saved! Redirecting to CV (research skipped)...')
        void notify('Application saved', 'Redirecting to CV (research skipped)')
        navigate(`/cv-preview/${researchId}`)
      } else {
        toast.success('Application saved! Redirecting to research...')
        void notify('Application saved', 'Redirecting to research...')
        navigate(`/research/${researchId}`)
      }
    } catch (error) {
      toast.error('Failed to save application')
      console.error(error)
    } finally {
      setSaving(false)
    }
  }

  const handleUrlPaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text')
    const urlRegex = /https?:\/\/[^\s]+/
    const match = text.match(urlRegex)
    if (match) {
      pasteHandledRef.current = true
      setUrl(normalizePastedUrl(match[0]))
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Add Internship Application</h1>
          <p className="text-gray-600 mt-1">Paste a job URL or enter details manually to start tailoring your CV</p>
        </div>
      </div>

      {/* Input Mode Selector */}
      <div className="card p-4 mb-6">
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setInputMode('url')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              inputMode === 'url' 
                ? 'bg-primary-600 text-white' 
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Globe className="w-4 h-4 mr-2" />
            Paste Job URL
          </button>
          <button
            onClick={() => setInputMode('manual')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              inputMode === 'manual'
                ? 'bg-primary-600 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Edit3 className="w-4 h-4 mr-2" />
            Manual Entry
          </button>
        </div>

        {inputMode === 'url' ? (
          <div className="space-y-4">
            <div>
              <label className="label">Job Posting URL</label>
              <div className="relative">
                <input
                  type="url"
                  value={url}
                  onChange={(e) => {
                    if (pasteHandledRef.current) { pasteHandledRef.current = false; return }
                    setUrl(normalizePastedUrl(e.target.value))
                  }}
                  onPaste={handleUrlPaste}
                  className="input pr-12"
                  placeholder="Paste job URL here (LinkedIn, Indeed, Welcome to the Jungle, etc.)"
                />
                <button
                  onClick={handleFetch}
                  disabled={fetching || !url.trim()}
                  className="absolute right-3 top-1/2 -translate-y-1/2 btn-primary text-sm px-4 py-1.5"
                >
                  {fetching ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Fetching...
                    </>
                  ) : (
                    <>
                      <Globe className="w-4 h-4 mr-1" />
                      Fetch Details
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm text-gray-500">
                Supported: LinkedIn, Indeed, Welcome to the Jungle, Glassdoor, company career pages
              </p>
            </div>

            {fetchedJob && (
              <div className="border border-green-200 bg-green-50 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <span className="font-medium text-green-800">Job details fetched successfully!</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="label">Title</label>
                    <p className="font-medium text-gray-900">{fetchedJob.title}</p>
                  </div>
                  <div>
                    <label className="label">Company</label>
                    <p className="font-medium text-gray-900">{fetchedJob.company}</p>
                  </div>
                  <div>
                    <label className="label">Location</label>
                    <p className="text-gray-600">{fetchedJob.location}</p>
                  </div>
                  <div>
                    <label className="label">Source</label>
                    <span className="badge badge-primary">{fetchedJob.source}</span>
                  </div>
                </div>
                <div className="mb-4">
                  <label className="label">Description</label>
                  <p className="text-gray-600 text-sm line-clamp-3">{fetchedJob.description}</p>
                </div>
                <div className="mb-4">
                  <label className="label">Requirements</label>
                  <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                    {fetchedJob.requirements.map((req, i) => (
                      <li key={i}>{req}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Paste-to-auto-fill */}
            <div className="p-4 rounded-lg border-2 border-dashed border-primary-200 space-y-3">
              <label className="label flex items-center gap-2" style={{ marginBottom: 0 }}>
                <Sparkles className="w-4 h-4 text-primary-600" />
                Paste everything here — auto-fill all columns
              </label>
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                onPaste={(e) => {
                  const t = e.clipboardData.getData('text')
                  if (t.trim().length >= 10) setTimeout(() => analyzePasteText(t), 0)
                }}
                rows={6}
                placeholder="Paste the full job posting or email here (Ctrl+V)… Title, Company, Location, Application URL, Description and Requirements are filled automatically."
                className="input resize-y font-mono text-sm"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => analyzePasteText()}
                  disabled={pasteText.trim().length < 10}
                  className="btn-secondary text-sm disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  Auto-fill columns
                </button>
                <span className="text-xs text-gray-500">Fills every field below from your pasted text. Everything stays editable before saving.</span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="label">Job Title *</label>
                <input
                  type="text"
                  value={jobData.title}
                  onChange={(e) => setJobData({...jobData, title: e.target.value})}
                  placeholder="e.g., Software Engineering Intern"
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="label">Company *</label>
                <input
                  type="text"
                  value={jobData.company}
                  onChange={(e) => setJobData({...jobData, company: e.target.value})}
                  placeholder="e.g., Google, Stripe, Datadog"
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="label">Location</label>
                <input
                  type="text"
                  value={jobData.location}
                  onChange={(e) => setJobData({...jobData, location: e.target.value})}
                  placeholder="e.g., Paris, France / Remote"
                  className="input"
                />
              </div>
              <div>
                <label className="label">Application URL</label>
                <input
                  type="url"
                  value={jobData.application_url}
                  onChange={(e) => setJobData({...jobData, application_url: e.target.value})}
                  placeholder="https://..."
                  className="input"
                />
              </div>
            </div>
            <div>
              <label className="label">Job Description</label>
              <textarea
                value={jobData.description}
                onChange={(e) => setJobData({...jobData, description: e.target.value})}
                rows={6}
                className="input resize-y"
                placeholder="Paste the full job description here..."
              />
            </div>
            <div>
              <label className="label">Requirements (one per line)</label>
              <textarea
                value={jobData.requirements}
                onChange={(e) => setJobData({...jobData, requirements: e.target.value})}
                rows={6}
                className="input resize-y font-mono text-sm"
                placeholder="Python, React, TypeScript
SQL, PostgreSQL
Docker, Kubernetes
AWS / GCP
Machine Learning basics"
              />
            </div>
          </div>
        )}
      </div>

      {/* User Context */}
      <div className="card p-6 mt-6">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <span className="p-2 rounded-lg bg-purple-100 text-purple-600">
            <span className="text-xl">💡</span>
          </span>
          Your Context (Optional)
        </h3>
        <p className="text-gray-600 mb-4">
          Add any personal context to help tailor your CV: why this role, specific interests, 
          referral info, or anything else relevant.
        </p>
        <textarea
          value={userContext}
          onChange={(e) => setUserContext(e.target.value)}
          rows={4}
          className="input resize-y"
          placeholder="e.g., I'm particularly interested in their work on distributed systems. 
I have a referral from a current employee. I want to highlight my distributed systems coursework and my SISP project..."
        />
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-gray-200">
        <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={skipResearch}
            onChange={(e) => {
              setSkipResearch(e.target.checked)
              try { localStorage.setItem('cvp_skip_research', e.target.checked ? '1' : '0') } catch { /* ignore */ }
            }}
            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          <span>
            <strong>Skip company research</strong> <span className="text-gray-400">(optional — no SerpAPI / LinkedIn scraping)</span>
            <span className="block text-xs text-gray-500 mt-0.5">
              Go straight to the CV page after saving. Remembered for next time — uncheck to research again.
            </span>
          </span>
        </label>
        <div className="flex gap-4">
          <button
            onClick={() => window.history.back()}
            className="btn-secondary"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || (!fetchedJob && (!jobData.title?.trim() || !jobData.company?.trim()))}
            className="btn-primary"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Saving...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                {skipResearch
                  ? 'Save & Generate CV'
                  : fetchedJob ? 'Continue to Research' : 'Save & Research'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default JobInput