import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Building2, CheckCircle, FileText, Loader2, Mail, MapPin, Search, Send, Sparkles } from 'lucide-react'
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

function buildTemplate(roleVal: string, companyVal: string, nameVal = ''): string {
  const role = roleVal.trim() || 'internship'
  const company = companyVal.trim() || 'your company'
  const greeting = nameVal.trim() ? `Dear ${nameVal.trim()},` : 'Dear Hiring Team,'
  return (
    `${greeting}\n\n` +
    `I am writing to express my strong interest in the ${role} opportunity at ${company}. ` +
    `As a Software Engineering student at INSAT (currently in Year 3 of 5, ranked top 3% in Year 1 and top 9% in Year 2), I combine mathematical optimisation, machine learning and embedded systems with experience taking research ideas through to working systems.\n\n` +
    `Most relevantly, I led the Smart CapEx project at Orange Tunisie (Orange Summer Challenge 2026, national first prize), building a multi-objective optimizer for 4G/5G investment decisions over 100M+ hourly radio records. My research at INSAT includes the SISP inter-satellite protocol in C++ (273/273 tests passing, 94.3% RMSE reduction) and a first-author IEEE paper on hybrid AI-hardware fault prevention for CubeSats, presented at ICCSIC 2026.\n\n` +
    `What draws me to ${company} is the opportunity to apply this background — Python, TypeScript, PyTorch, optimisation (Gurobi/MILP) and embedded systems — to your team's challenges. I would welcome the chance to discuss how my experience fits your needs.\n\n` +
    `Thank you for your consideration.\n\n` +
    `Best regards,\nTalel Laarif\n+216 93 810 188 | talellaarif50@gmail.com\nlinkedin.com/in/laarif-talel | github.com/talelas`
  )
}

interface ParsedPosting {
  email: string
  cc: string
  subject: string
  body: string
  name: string
  company: string
  role: string
  location: string
  url: string
}

function parsePosting(raw: string): ParsedPosting {
  const text = raw || ''
  const lines = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)

  // Email headers first (EN + FR): To/À, Cc, Subject/Objet — explicit labels
  // always win over heuristics, and Cc addresses are never the main recipient.
  const headerValue = (labels: string[]): string => {
    const m = text.match(new RegExp(`(?:^|\\n)\\s*(?:${labels.join('|')})\\s*:\\s*([^\\n]{1,300})`, 'i'))
    return m ? m[1].trim() : ''
  }
  const extractEmails = (s: string): string[] =>
    (s.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).map((e) => e.replace(/[.,;:]+$/, ''))

  const toLine = headerValue(['to', 'à', 'destinataire'])
  const toLineAddrs = extractEmails(toLine)
  const ccAddrs = extractEmails(headerValue(['cc', 'en copie']))
  const subject = headerValue(['objet', 'subject']).slice(0, 200)

  const ccSet = new Set(ccAddrs.map((e) => e.toLowerCase()))
  const allEmails = extractEmails(text).filter((e) => !/\.(png|jpe?g|gif|svg|webp)$/i.test(e))
  const emails = allEmails.filter((e) => !ccSet.has(e.toLowerCase()))
  const email =
    toLineAddrs.find((e) => !ccSet.has(e.toLowerCase())) ||
    emails.find((e) => /hr|recruit|career|talent|job|hiring|apply|application|contact/i.test(e.split('@')[0])) ||
    emails[0] || ''
  const cc = ccAddrs.filter((e) => e.toLowerCase() !== email.toLowerCase()).join(', ')

  const urls = (text.match(/https?:\/\/[^\s<>"')]+/g) || []).map(cleanUrlToken)
  const url = urls.find((u) => /apply|career|job|posting|position/i.test(u)) || urls[0] || ''

  let role = ''
  const labeledRole =
    text.match(/(?:job\s*)?title\s*[:\-]\s*([^\n]{3,90})/i) ||
    text.match(/(?:position|role|poste|intitulé(?:\s+du\s+poste)?|titre(?:\s+du\s+poste)?)\s*[:\-]\s*([^\n]{3,90})/i)
  if (labeledRole) role = labeledRole[1]
  if (!role) {
    const m = text.match(/(?:hiring|looking for|seeking|recruiting|recrute|recherche)(?:\s+for)?\s+(?:a|an|the|un|une)?\s*([^\n.,:;]{3,90})/i)
    if (m) role = m[1].split(/\s+(?:at|with|to join|to work|to be|chez|pour)\s+/i)[0]
  }
  if (!role) {
    // skip header lines (they carry labels, not the role itself)
    const cand = lines.slice(0, 14).find(
      (l) =>
        /(intern|software|developer|engineer|data|frontend|backend|full.?stack|devops|analyst|scientist|stage|alternance|apprenti)/i.test(l) &&
        !l.includes('@') && !l.includes('http') &&
        !/^(objet|subject|to|à|cc|de|from|destinataire)\s*:/i.test(l),
    )
    if (cand) role = cand
  }
  if (!role && subject) {
    // e.g. subject "Stage/Alternance 2027 — ..." or "... — Talel Laarif"
    const firstSeg = subject.split('—')[0].trim()
    if (/(stage|alternance|intern|emploi|poste)/i.test(firstSeg) && firstSeg.length <= 60) role = firstSeg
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
    const root = (email.split('@')[1]?.split('.')[0] || url.replace(/^https?:\/\//, '').split('/')[0].split('.')[0] || '')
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

  // Body: for full-email pastes — take everything from the greeting line
  // onward (signature included). Requires a Subject/Objet header OR a
  // recognisable closing, so plain job postings never become the message.
  let body = ''
  const gIdx = text.search(/(?:^|\n)\s*(?:Dear|Bonjour|Hello|Hi|Salut|Bonsoir)(?:\s|,|!|:)/i)
  if (gIdx >= 0) {
    const cand = text.slice(gIdx).trim()
    const hasClosing = /(best regards|kind regards|warm regards|cordialement|bien cordialement|regards,)/i.test(cand)
    if (cand.length > 40 && (subject || hasClosing)) body = cand
  }

  let name = ''
  // Greeting: Dear/Bonjour/Hello… (with or without a title)
  const greetM = text.match(
    /(?:Dear|Bonjour|Hello|Hi|Salut|Bonsoir)\s+(?:(?:Professor|Prof\.|Dr\.|Mr\.|Mrs\.|Ms\.|Mme|M\.|Monsieur|Madame|Professeur)\s+)?([A-ZÀ-Ÿ][^\n,;:!]{1,50}?)(?:,|!|\n|$)/,
  )
  if (greetM) name = greetM[1].trim().replace(/\.$/, '')
  if (!name) {
    // "To: Name <a@b>" / "À : Name <a@b>" on a header line
    const toM = toLine.match(/^([^<\n]{2,60}?)\s*</)
    if (toM && !extractEmails(toM[1]).length) name = toM[1].trim()
  }
  if (!name) {
    const toM = text.match(/(?:^|\n)\s*(?:To|À)\s*:\s*([A-ZÀ-Ÿ][^\n<]{1,50}?)\s*</)
    if (toM) name = toM[1].trim()
  }

  return { email, cc, subject, body, name, company, role, location, url }
}

export function QuickApply() {
  const navigate = useNavigate()
  const cvRef = useRef<HTMLInputElement>(null)
  const coverRef = useRef<HTMLInputElement>(null)

  const [toEmail, setToEmail] = useState('')
  const [ccEmails, setCcEmails] = useState('')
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
    const tpl = buildTemplate(role, company, recipientName)
    autoMessageRef.current = tpl
    setMessage(tpl)
  }

  const [pasteText, setPasteText] = useState('')
  const [pasteAttempted, setPasteAttempted] = useState(false)
  const [recipientName, setRecipientName] = useState('')
  const [emailCandidates, setEmailCandidates] = useState<{ email: string; source: string; link: string }[]>([])
  const [findingEmail, setFindingEmail] = useState(false)
  // Last auto-generated subject/message values: a new paste refreshes these,
  // while text the user edited manually is preserved.
  const autoSubjectRef = useRef('')
  const autoMessageRef = useRef('')
  // Same tracking for the addressing fields (email/CC): a new paste refreshes
  // them, and a paste WITHOUT them clears the stale auto-filled value instead
  // of silently keeping the previous recipient/CC.
  const autoEmailRef = useRef('')
  const autoCcRef = useRef('')

  const handleFindEmail = async () => {
    if (!recipientName.trim()) {
      toast.error('Enter the person\'s name first')
      return
    }
    setFindingEmail(true)
    setEmailCandidates([])
    try {
      const res = await api.findEmail(recipientName.trim(), company.trim())
      const cands = res?.candidates || []
      setEmailCandidates(cands)
      if (!cands.length) toast.error('No email found on the web for this name — type it manually')
      else toast.success(`Found ${cands.length} candidate${cands.length === 1 ? '' : 's'} — click one to use it`)
    } catch (err: any) {
      toast.error(err?.message || 'Email search failed')
    } finally {
      setFindingEmail(false)
    }
  }

  const analyzePasteText = (raw?: string) => {
    const text = (raw ?? pasteText).trim()
    if (text.length < 10) {
      toast.error('Paste a job posting or email first')
      return
    }
    setPasteAttempted(true)
    const p = parsePosting(text)
    const filled: string[] = []
    // Addressing fields: refresh on each paste; clear stale auto-filled
    // values when the new paste has none (manual edits are preserved).
    if (p.email) {
      if (!toEmail.trim() || toEmail === autoEmailRef.current) {
        setToEmail(p.email); autoEmailRef.current = p.email; filled.push('email')
      }
    } else if (autoEmailRef.current && toEmail === autoEmailRef.current) {
      setToEmail(''); autoEmailRef.current = ''; filled.push('email (cleared)')
    }
    if (p.cc) {
      if (!ccEmails.trim() || ccEmails === autoCcRef.current) {
        setCcEmails(p.cc); autoCcRef.current = p.cc; filled.push('cc')
      }
    } else if (autoCcRef.current && ccEmails === autoCcRef.current) {
      setCcEmails(''); autoCcRef.current = ''; filled.push('cc (cleared)')
    }
    if (p.name) { setRecipientName(p.name); filled.push('recipient name') }
    if (p.company) { setCompany(p.company); filled.push('company') }
    if (p.role) { setRole(p.role); filled.push('role') }
    if (p.location) { setLocation(p.location); filled.push('location') }
    if (p.url) { setJobUrl(p.url); filled.push('job URL') }
    const finalRole = p.role || role.trim()
    const finalCompany = p.company || company.trim()
    // Explicit header subject (Objet:/Subject:) wins; otherwise derive one
    const newSubject =
      p.subject || (finalRole && finalCompany ? `Application for ${finalRole} - ${finalCompany}` : '')
    if (newSubject && (!subject.trim() || subject === autoSubjectRef.current)) {
      setSubject(newSubject)
      autoSubjectRef.current = newSubject
      filled.push(p.subject ? 'subject (from email header)' : 'subject')
    }
    if (p.body) {
      // A pasted email body always wins: pasting (or clicking Auto-fill) is an
      // explicit request to use the new content — never keep the old message.
      setMessage(p.body)
      autoMessageRef.current = p.body
      filled.push('message (from email body)')
    } else if ((finalRole || finalCompany) && (!message.trim() || message === autoMessageRef.current)) {
      const tpl = buildTemplate(finalRole, finalCompany, p.name || recipientName)
      setMessage(tpl)
      autoMessageRef.current = tpl
      filled.push('message template')
    }
    if (filled.length) toast.success(`Auto-filled: ${filled.join(', ')}`)
    else toast.error('No email / company / role found in pasted text — fill the fields manually')
  }

  const canSend =
    !sending &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail.trim()) &&
    message.trim() !== '' &&
    cvFile !== null

  // Red dot on a field label = not extracted from the paste (or still empty
  // for required fields) — the user must fill it in manually.
  const missingDot = (show: boolean) =>
    show ? (
      <span
        className="ml-1.5 inline-block h-2 w-2 rounded-full bg-red-500 align-middle"
        title="Not extracted — please fill in"
      />
    ) : null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cvError = validateFile(cvFile, 'CV')
    if (cvError) { toast.error(cvError); return }
    const coverError = validateFile(coverFile, 'Cover letter')
    if (coverError) { toast.error(coverError); return }
    const ccList = ccEmails.split(/[;,]/).map((a) => a.trim()).filter(Boolean)
    const badCc = ccList.find((a) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a))
    if (badCc) { toast.error(`Invalid CC address: ${badCc}`); return }
    if (!canSend) return

    const form = new FormData()
    form.append('to_email', toEmail.trim())
    if (ccList.length) form.append('cc_emails', ccList.join(', '))
    form.append('company', company.trim())
    form.append('role', role.trim())
    form.append('message', message.trim())
    if (subject.trim()) form.append('subject', subject.trim())
    if (location.trim()) form.append('location', location.trim())
    if (recipientName.trim()) form.append('recipient_name', recipientName.trim())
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
    setToEmail(''); setCcEmails(''); setCompany(''); setRole(''); setLocation(''); setJobUrl('')
    setSubject(''); setMessage(''); setCvFile(null); setCoverFile(null); setResult(null); setPasteText(''); setPasteAttempted(false); autoSubjectRef.current = ''; autoMessageRef.current = ''; autoEmailRef.current = ''; autoCcRef.current = ''; setRecipientName(''); setEmailCandidates([])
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
        <div>
          <label className="label">Recipient name <span className="text-gray-400 font-normal">(optional — e.g. Prof. Smith)</span>{missingDot(pasteAttempted && !recipientName.trim())}</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Professor / recruiter name"
              className="input flex-1"
            />
            <button
              type="button"
              onClick={handleFindEmail}
              disabled={findingEmail || !recipientName.trim()}
              className="btn-secondary whitespace-nowrap disabled:opacity-50"
            >
              {findingEmail ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Searching…
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 mr-2" />
                  Find email
                </>
              )}
            </button>
          </div>
          {emailCandidates.length > 0 && (
            <div className="mt-2 space-y-1.5">
              <p className="text-xs text-gray-500">Found on the web — click to use:</p>
              {emailCandidates.map((c) => (
                <button
                  key={c.email}
                  type="button"
                  onClick={() => setToEmail(c.email)}
                  className="block w-full text-left text-sm px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50"
                >
                  <span className="font-medium text-gray-900 break-all">{c.email}</span>
                  {c.source && <span className="block text-xs text-gray-500 truncate">{c.source}</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Email address *{missingDot(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail.trim()))}</label>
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
            <label className="label">Company <span className="text-gray-400 font-normal">(optional)</span>{missingDot(pasteAttempted && !company.trim())}</label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              placeholder="Company name"
              className="input pl-10"
              />
            </div>
          </div>
          <div>
            <label className="label">Role / Internship title <span className="text-gray-400 font-normal">(optional)</span>{missingDot(pasteAttempted && !role.trim())}</label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Software Engineering Intern"
              className="input"
            />
          </div>
          <div>
            <label className="label">Location{missingDot(pasteAttempted && !location.trim())}</label>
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
            <label className="label">Job posting URL (optional){missingDot(pasteAttempted && !jobUrl.trim())}</label>
            <input
              type="url"
              value={jobUrl}
              onChange={(e) => { const m = e.target.value.match(/https?:\/\/[^\s]+/); setJobUrl(m ? cleanUrlToken(m[0]) : e.target.value) }}
              placeholder="https://…"
              className="input"
            />
          </div>
          <div className="md:col-span-2">
            <label className="label">Subject (optional — auto-filled if blank){missingDot(pasteAttempted && !subject.trim())}</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={role.trim() && company.trim() ? `Application for ${role.trim()} - ${company.trim()}` : 'Application for June 2027 internship'}
              className="input"
            />
          </div>
          <div className="md:col-span-2">
            <label className="label">CC <span className="text-gray-400 font-normal">(optional — comma separated, e.g. prof@university.edu, hr@lab.edu)</span>{missingDot(pasteAttempted && !ccEmails.trim())}</label>
            <input
              type="text"
              value={ccEmails}
              onChange={(e) => setCcEmails(e.target.value)}
              placeholder="cc addresses…"
              className="input"
            />
          </div>
        </div>

        {/* Message */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="label" style={{ marginBottom: 0 }}>Message *{missingDot(!message.trim())}</label>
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
            <label className="label">CV * <span className="text-gray-400 font-normal">(PDF/DOC, max 10 MB)</span>{missingDot(!cvFile)}</label>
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
                  ? `Sent to ${toEmail}${result.cc?.length ? ` (CC: ${result.cc.join(', ')})` : ''}. Tracker status: Applied.`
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
