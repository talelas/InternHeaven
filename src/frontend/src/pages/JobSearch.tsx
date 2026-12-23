import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, MapPin, Building2, Clock, Loader2, ArrowRight, ExternalLink } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { api } from '@/lib/api'

interface JobResult {
  id: string
  title: string
  company: string
  location: string
  via: string
  description: string
  apply_link: string
  posted_at: string
  schedule: string
  work_from_home: boolean
}

export function JobSearch() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [location, setLocation] = useState('')
  const [loading, setLoading] = useState(false)
  const [jobs, setJobs] = useState<JobResult[]>([])
  const [searched, setSearched] = useState(false)

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!q.trim()) {
      toast.error('Enter keywords, e.g. "software engineering intern"')
      return
    }
    setLoading(true)
    try {
      const data = await api.searchJobs(q.trim(), location.trim())
      const results: JobResult[] = data.jobs || []
      setJobs(results)
      setSearched(true)
      if (!results.length) toast.success('No jobs found — try broader keywords or another location')
    } catch (err: any) {
      toast.error(err?.message || 'Job search failed — check your SerpAPI key in Settings')
    } finally {
      setLoading(false)
    }
  }

  const handleResearch = (job: JobResult) => {
    const id = job.id || crypto.randomUUID()
    try {
      sessionStorage.setItem('pendingJob', JSON.stringify({
        id,
        title: job.title,
        company: job.company,
        location: job.location,
        description: job.description,
        url: job.apply_link,
        requirements: [] as string[],
        source: job.via || 'SerpAPI',
      }))
    } catch {
      // storage unavailable - research page will ask for manual entry
    }
    let skip = false
    try { skip = localStorage.getItem('cvp_skip_research') === '1' } catch { /* ignore */ }
    navigate(skip ? `/cv-preview/${id}` : `/research/${id}`)
  }

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Search Jobs</h1>
        <p className="text-gray-600 mt-1">Find internships via Google Jobs (SerpAPI), then research and tailor your CV in one click</p>
      </div>

      {/* Search form */}
      <form onSubmit={handleSearch} className="card p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <label className="label">Keywords</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. software engineering intern, data science internship"
                className="input pl-10"
              />
            </div>
          </div>
          <div className="md:w-64">
            <label className="label">Location (optional)</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Tunis, Paris, Austin (empty = anywhere)"
                className="input pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {([['Tunis', 'Tunis, Tunisia'], ['France', 'France'], ['Remote', 'Remote'], ['Anywhere', '']] as const).map(([label, val]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setLocation(val)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${location === val ? 'bg-primary-600 text-white border-primary-600' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={loading || !q.trim()} className="btn-primary whitespace-nowrap">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 mr-2" />
                  Search
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Results */}
      {loading && (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        </div>
      )}

      {!loading && searched && jobs.length === 0 && (
        <div className="card p-8 text-center text-gray-500">
          No jobs matched your search. Try broader keywords, or clear the location filter.
        </div>
      )}

      {!loading && jobs.length > 0 && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">{jobs.length} job{jobs.length === 1 ? '' : 's'} found</p>
          {jobs.map((job, i) => (
            <div key={job.id || i} className="card p-5 card-hover animate-in">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 text-lg leading-snug">{job.title}</h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-gray-600">
                    {job.company && (
                      <span className="flex items-center gap-1">
                        <Building2 className="w-4 h-4" /> {job.company}
                      </span>
                    )}
                    {job.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-4 h-4" /> {job.location}
                      </span>
                    )}
                    {job.posted_at && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4" /> {job.posted_at}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {job.via && <span className="badge badge-gray">via {job.via}</span>}
                    {job.schedule && <span className="badge badge-gray">{job.schedule}</span>}
                    {job.work_from_home && <span className="badge badge-success">Remote</span>}
                  </div>
                  {job.description && (
                    <p className="text-sm text-gray-600 mt-3 line-clamp-3">{job.description}</p>
                  )}
                </div>
                <div className="flex md:flex-col gap-2 flex-shrink-0">
                  <button onClick={() => handleResearch(job)} className="btn-primary text-sm whitespace-nowrap">
                    Research & Tailor <ArrowRight className="w-4 h-4 ml-1" />
                  </button>
                  {job.apply_link && (
                    <a
                      href={job.apply_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary text-sm whitespace-nowrap text-center"
                    >
                      Apply <ExternalLink className="w-4 h-4 ml-1 inline" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && !searched && (
        <div className="card p-8 text-center text-gray-500">
          Search by role and location above — results appear here, ready to research and tailor.
        </div>
      )}
    </div>
  )
}

export default JobSearch
