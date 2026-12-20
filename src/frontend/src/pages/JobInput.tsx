import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Link, Plus, Loader2, Globe, Edit3, Trash2, CheckCircle, AlertCircle } from 'lucide-react'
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

export function JobInput() {
  const navigate = useNavigate()
  const [inputMode, setInputMode] = useState<'url' | 'manual'>('url')
  const [url, setUrl] = useState('')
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
  const [userContext, setUserContext] = useState('')

  const handleFetch = async () => {
    if (!url.trim()) {
      toast.error('Please enter a job URL')
      return
    }

    setFetching(true)
    try {
      const cleanUrl = url.trim().match(/https?:\/\/[^\s]+/)?.[0] || url.trim()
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
      
      // Save to tracker
      const saveResult = await api.saveApplication({
        id: crypto.randomUUID(),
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

      toast.success('Application saved! Redirecting to research...')
      void notify('Application saved', 'Redirecting to research...')
      const researchId = fetchedJob?.id || crypto.randomUUID()
      try {
        sessionStorage.setItem('pendingJob', JSON.stringify({ ...jobToSave, id: researchId, user_context: userContext }))
      } catch { /* ignore */ }
      navigate(`/research/${researchId}`)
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
      setUrl(match[0])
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
                  onChange={(e) => { const m = e.target.value.match(/https?:\/\/[^\s]+/); setUrl(m ? m[0] : e.target.value) }}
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
      <div className="flex justify-end gap-4 pt-4 border-t border-gray-200">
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
              {fetchedJob ? 'Continue to Research' : 'Save & Research'}
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default JobInput