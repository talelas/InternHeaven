import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Building2, CheckCircle, FileText, Loader2, Mail, MapPin, Send, Sparkles } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { api } from '@/lib/api'
import { notify } from '@/lib/notify'

const MAX_BYTES = 10 * 1024 * 1024

function validateFile(file: File | null, label: string): string | null {
  if (!file) return null
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (!['pdf', 'doc', 'docx'].includes(ext || '')) return `${label} must be PDF, DOC or DOCX`
  if (file.size > MAX_BYTES) return `${label} is larger than 10 MB`
  return null
}

function fmtSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function cleanUrlToken(u: string): string {
  let s = u.replace(/[.,;:]+$/, '')
  const idx = s.slice(8).search(/https?:\/\//)
  if (idx >= 0) s = s.slice(0, idx + 8)
  return s
}

function buildTemplate(roleVal: string, companyVal: string): string {
  return (
    `Dear Hiring Team,\n\n` +
    `I am writing to express my strong interest in the ${roleVal.trim() || 'internship'} opportunity at ${companyVal.trim() || 'your company'}. ` +
    `As a Software Engineering student at INSAT (currently in Year 3 of 5, top 3% in Year 1 and top 9% in Year 2), with research and project experience in mathematical optimisation, machine learning and embedded systems, I believe I can contribute to your team.\n\n` +
    `I would welcome the opportunity to discuss how my background fits your needs. Thank you for your consideration.\n\n` +
    `Best regards,\nTalel Laarif`
  )
}

interface ParsedPosting {
  email: string
  company: string
  role: string
  location: string
  url: string
}

function parsePosting(raw: string): ParsedPosting {
  const text = raw || ''
  const lines = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)

  const emails = (text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [])
    .map((e) => e.replace(/[.,;:]+$/, ''))
    .filter((e) => !/\.(png|jpe?g|gif|svg|webp)$/i.test(e))
  const email = emails.find((e) => /hr|recruit|career|talent|job|hiring|apply|application|contact/i.test(e.split('@')[0])) || emails[0] || ''

  const urls = (text.match(/https?:\/\/[^\s<>"')]+/g) || []).map(cleanUrlToken)
  const url = urls.find((u) => /apply|career|job|posting|position/i.test(u)) || urls[0] || ''

  let role = ''
  const labeledRole = text.match(/(?:job\s*)?title\s*[:\-]\s*([^\n]{3,90})/i) || text.match(/(?:position|role)\s*[:\-]\s*([^\n]{3,90})/i)
  if (labeledRole) role = labeledRole[1]
  if (!role) {
    const m = text.match(/(?:hiring|looking for|seeking|recruiting)(?:\s+for)?\s+(?:a|an|the)?\s*([^\n.,:;]{3,90})/i)
    if (m) role = m[1].split(/\s+(?:at|with|to join|to work|to be)\s+/i)[0]
  }
  if (!role) {
    const cand = lines.slice(0, 14).find((l) => /(intern|software|developer|engineer|data|frontend|backend|full.?stack|devops|analyst|scientist)/i.test(l) && !l.includes('@') && !l.includes('http'))
    if (cand) role = cand
  }
  role = role.replace(/^[-*•\s]+/, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '').slice(0, 90)

  let company = ''
  const labeledCo = text.match(/(?:company|employer|organization|organisation)\s*[:\-]\s*([^\n]{2,70})/i)
  if (labeledCo) company = labeledCo[1].split(/,|\s-\s/)[0].trim()
  if (!company) {
    const m = text.slice(0, 3000).match(/\bat\s+([A-Z][A-Za-z0-9&.'’ -]{1,50}?)(?:\s+(?:is hiring|recruits|seeks)|\.|,|\n|$)/)
    if (m) company = m[1].trim()
  }
  if (!company) {
    const m = text.match(/([A-Z][A-Za-z0-9&.'’ -]{1,50}?)\s+is hiring/i)
    if (m) company = m[1].trim()
  }
  if (!company) {
    const root = (email.split('@')[1] || url.replace(/^https?:\/\//, '').split('/')[0].split('.')[0] || '')
    if (root && !/^(gmail|yahoo|outlook|hotmail|proton|icloud)$/i.test(root)) {
      company = root.charAt(0).toUpperCase() + root.slice(1)
    }
  }

  let location = ''
  const labeledLoc = text.match(/(?:location|based in|work location|lieu)\s*[:\-]\s*([^\n]{2,60})/i)
  if (labeledLoc) location = labeledLoc[1].trim().slice(0, 60)
  if (!location) {
    const known = ['Tunis, Tunisia', 'Hybrid', 'Remote', 'Tunis', 'Paris, France', 'Paris', 'France', 'Tunisia']
    let best: string | null = null
    let bestIdx = Infinity
    for (const k of known) {
      const i = text.toLowerCase().indexOf(k.toLowerCase())
      if (i >= 0 && i < bestIdx) { best = k; bestIdx = i }
    }
    if (best) location = best
  }

  return { email, company, role, location, url }
}

export function QuickApply() {
  const navigate = useNavigate()
  const cvRef = useRef<HTMLInputElement>(null)
  const coverRef = useRef<HTMLInputElement>(null)

  const [toEmail, setToEmail] = useState('')
  const [company, setCompany] = useState('')
  const [role, setRole] = useState('')
  const [location, setLocation] = useState('')
  const [jobUrl, setJobUrl] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [cvFile, setCvFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [smtpConfigured, setSmtpConfigured] = useState<boolean | null>(null)
  const [result, setResult] = useState<any>(null)

  useEffect(() => {
    api.getConfig()
      .then((cfg) => setSmtpConfigured(!!(cfg?.smtp_user && cfg?.smtp_pass)))
      .catch(() => setSmtpConfigured(null))
  }, [])

  const insertTemplate = () => {
    setMessage(buildTemplate(role, company))
  }

  const [pasteText, setPasteText] = useState('')

  const analyzePasteText = (raw?: string) => {
    const text = (raw ?? pasteText).trim()
    if (text.length < 10) {
      toast.error('Paste a job posting or email first')
      return
    }
    const p = parsePosting(text)
    const filled: string[] = []
    if (p.email) { setToEmail(p.email); filled.push('email') }
    if (p.company) { setCompany(p.company); filled.push('company') }
    if (p.role) { setRole(p.role); filled.push('role') }
    if (p.location) { setLocation(p.location); filled.push('location') }
    if (p.url) { setJobUrl(p.url); filled.push('job URL') }
    const finalRole = p.role || role.trim()
    const finalCompany = p.company || company.trim()
    if (!subject.trim() && finalRole && finalCompany) {
      setSubject(`Application for ${finalRole} - ${finalCompany}`)
      filled.push('subject')
    }
    if (!message.trim() && (finalRole || finalCompany)) {
      setMessage(buildTemplate(finalRole, finalCompany))
      filled.push('message template')
    }
    if (filled.length) toast.success(`Auto-filled: ${filled.join(', ')}`)
    else toast.error('No email / company / role found in pasted text — fill the fields manually')
  }

  const canSend =
    !sending &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail.trim()) &&
    company.trim() !== '' &&
    role.trim() !== '' &&
    message.trim() !== '' &&
    cvFile !== null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cvError = validateFile(cvFile, 'CV')
    if (cvError) { toast.error(cvError); return }
    const coverError = validateFile(coverFile, 'Cover letter')
    if (coverError) { toast.error(coverError); return }
    if (!canSend) return

    const form = new FormData()
    form.append('to_email', toEmail.trim())
    form.append('company', company.trim())
    form.append('role', role.trim())
    form.append('message', message.trim())
    if (subject.trim()) form.append('subject', subject.trim())
    if (location.trim()) form.append('location', location.trim())
    if (jobUrl.trim()) form.append('job_url', jobUrl.trim())
    if (cvFile) form.append('cv', cvFile)
    if (coverFile) form.append('cover_letter', coverFile)

    setSending(true)
    setResult(null)
    try {
      const res = await api.sendQuickApply(form)
      setResult(res)
      if (res?.email_success) {
        toast.success('Application emailed and saved to tracker!')
        void notify('Application sent', `${role.trim()} at ${company.trim()}`)
      } else {
        toast.error(`Email failed: ${res?.email?.error || 'unknown error'} — saved as Draft in tracker`)
        void notify('Application email failed', `${role.trim()} at ${company.trim()} saved as Draft`)
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send application')
    } finally {
      setSending(false)
    }
  }

  const resetForm = () => {
    setToEmail(''); setCompany(''); setRole(''); setLocation(''); setJobUrl('')
    setSubject(''); setMessage(''); setCvFile(null); setCoverFile(null); setResult(null); setPasteText('')
    if (cvRef.current) cvRef.current.value = ''
    if (coverRef.current) coverRef.current.value = ''
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in">
      <div className="mb-2">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Send className="w-6 h-6 text-primary-600" />
          Quick Apply
        </h1>
        <p className="text-gray-600 mt-1">
          Write your message, upload your CV, and send — the application is emailed via your SMTP settings and automatically added to your tracker.
        </p>
      </div>

      {smtpConfigured === false && (
        <div className="flex items-start gap-3 p-4 rounded-lg bg-yellow-50 border border-yellow-200 text-sm text-yellow-800">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>
            SMTP is not configured yet, so sending will fail (submissions are still saved as Drafts).
            Add your Gmail App Password in <Link to="/settings" className="underline font-medium">Settings → Email (SMTP)</Link>.
          </span>
        </div>
      )}

      {/* Paste-to-auto-fill */}
      <div className="card p-5 space-y-3 border-2 border-dashed border-primary-200">
        <label className="label flex items-center gap-2" style={{ marginBottom: 0 }}>
          <Sparkles className="w-4 h-4 text-primary-600" />
          Paste a job posting / email — auto-fill everything
        </label>
        <textarea
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          onPaste={(e) => {
            const t = e.clipboardData.getData('text')
            if (t.trim().length >= 10) setTimeout(() => analyzePasteText(t), 0)
          }}
          rows={5}
          placeholder="Paste the whole job posting or email here (Ctrl+V)… we extract the recipient email, company, role, location and URL automatically."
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
            Auto-fill fields
          </button>
          <span className="text-xs text-gray-500">
            Fills email, company, role, location, URL, subject and a message template. Everything stays editable before sending.
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        {/* Recipient + internship details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Email address *</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="email"
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="hr@company.com"
                className="input pl-10"
                required
              />
            </div>
          </div>
          <div>
            <label className="label">Company *</label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Company name"
                className="input pl-10"
                required
              />
            </div>
          </div>
          <div>
            <label className="label">Role / Internship title *</label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Software Engineering Intern"
              className="input"
              required
            />
          </div>
          <div>
            <label className="label">Location</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Tunis, Hybrid"
                className="input pl-10"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="label">Job posting URL (optional)</label>
            <input
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="https://…"
              className="input"
            />
          </div>
          <div className="md:col-span-2">
            <label className="label">Subject (optional — auto-filled if blank)</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={role.trim() && company.trim() ? `Application for ${role.trim()} - ${company.trim()}` : 'Application for June 2027 internship'}
              className="input"
            />
          </div>
        </div>

        {/* Message */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="label" style={{ marginBottom: 0 }}>Message *</label>
            <button type="button" onClick={insertTemplate} className="text-xs text-primary-600 hover:underline font-medium">
              Insert template
            </button>
          </div>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={9}
            placeholder="Write your application email…"
            className="input resize-y"
            required
          />
        </div>

        {/* Uploads */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">CV * <span className="text-gray-400 font-normal">(PDF/DOC, max 10 MB)</span></label>
            <input
              ref={cvRef}
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setCvFile(e.target.files?.[0] || null)}
              className="input"
              required
            />
            {cvFile && (
              <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
                <FileText className="w-4 h-4" /> {cvFile.name} ({fmtSize(cvFile.size)})
              </p>
            )}
          </div>
          <div>
            <label className="label">Cover letter <span className="text-gray-400 font-normal">(optional)</span></label>
            <input
              ref={coverRef}
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              className="input"
            />
            {coverFile && (
              <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
                <FileText className="w-4 h-4" /> {coverFile.name} ({fmtSize(coverFile.size)})
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button type="submit" disabled={!canSend} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
            {sending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Sending…
              </>
            ) : (
              <>
                <Send className="w-4 h-4 mr-2" />
                Send application
              </>
            )}
          </button>
          <span className="text-xs text-gray-500">
            Sends via your SMTP settings and adds the internship to your tracker (status: {smtpConfigured === false ? 'Draft if send fails' : 'Applied'}).
          </span>
        </div>
      </form>

      {result && (
        <div className={`card p-5 animate-in ${result.email_success ? 'border-green-200' : 'border-yellow-200'}`}>
          <div className="flex items-start gap-3">
            {result.email_success
              ? <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
              : <AlertCircle className="w-6 h-6 text-yellow-600 flex-shrink-0" />}
            <div className="min-w-0">
              <h3 className="font-semibold text-gray-900">
                {result.email_success ? 'Application emailed and saved' : 'Email failed — saved as Draft in tracker'}
              </h3>
              <p className="text-sm text-gray-600 mt-1 break-words">
                {result.email_success
                  ? `Sent to ${toEmail}. Tracker status: Applied.`
                  : `Error: ${result.email?.error || 'unknown'} — fix SMTP in Settings, then resend from this page (your message and file are still here).`}
              </p>
              {result.cv_path && (
                <p className="text-xs text-gray-400 mt-2 break-all">CV saved: {result.cv_path}</p>
              )}
              <div className="flex flex-wrap gap-2 mt-3">
                <button onClick={() => navigate('/tracker')} className="btn-secondary text-sm">View tracker</button>
                <button onClick={resetForm} className="btn-secondary text-sm">Send another</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default QuickApply
