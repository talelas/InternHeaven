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
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (jobId) {
      loadCV(jobId)
    }
  }, [jobId])

  const loadCV = async (id: string) => {
    setLoading(true)
    setLoadError('')
    try {
      // Real flow only: tailor against the job saved by JobInput/ResearchView.
      // No demo/mock CV is ever presented as the user's tailored CV.
      const pending = sessionStorage.getItem('pendingJob')
      const job = pending ? JSON.parse(pending) : null
      if (!job || (job.id && job.id !== id)) {
        setLoadError(
          'No job found for this page. Start from Add Job or Job Search so the CV can be tailored to a real position.',
        )
        setCv(null)
        return
      }
      const researchRaw = sessionStorage.getItem('researchResult')
      const research = researchRaw ? (JSON.parse(researchRaw).research || {}) : {}
      const tailored = await api.tailorCv({
        job,
        research,
        user_context: job.user_context || '',
        language: 'en',
        generate_cover_letter: false,
      })
      if (!tailored || (!tailored.summary && !tailored.experience?.length)) {
        throw new Error('Tailoring returned an empty CV — try again.')
      }
      setCv({
        ...tailored,
        personal_info: {
          name: 'Talel Laarif',
          email: 'talellaarif50@gmail.com',
          phone: '+216 93 810 188',
          location: 'Tunis, Tunisia',
          linkedin: 'linkedin.com/in/laarif-talel',
          github: 'github.com/talelas',
          ...(tailored.personal_info || {}),
        },
      })
    } catch (error: any) {
      console.error('Failed to load CV:', error)
      setLoadError(error?.message || 'CV tailoring failed. Check that the backend is running, then try again.')
      setCv(null)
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

  if (!cv) {
    return (
      <div className="card p-8 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
        <h3 className="text-lg font-semibold text-gray-900">No tailored CV yet</h3>
        <p className="text-sm text-gray-600 max-w-xl mx-auto">{loadError || 'Something went wrong while tailoring your CV.'}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button onClick={() => jobId && loadCV(jobId)} className="btn-primary">Retry tailoring</button>
          <button onClick={() => navigate('/job-input')} className="btn-secondary">Go to Add Job</button>
          <button onClick={() => navigate('/search')} className="btn-secondary">Search jobs</button>
        </div>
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