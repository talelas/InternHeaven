import React, { useState } from 'react'
import { Code, Download, Loader2, Play } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { api } from '@/lib/api'
import { notify } from '@/lib/notify'

const DEFAULT_TEMPLATE = String.raw`\documentclass[9pt,a4paper]{extarticle}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage[margin=1.2cm,top=1.05cm,bottom=1.05cm]{geometry}
\usepackage{enumitem}
\usepackage{titlesec}
\usepackage{xcolor}
\usepackage{hyperref}
\usepackage{microtype}

\definecolor{navy}{HTML}{17365D}
\hypersetup{colorlinks=true,urlcolor=navy}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\setlength{\parskip}{0pt}
\setlist[itemize]{leftmargin=12pt,itemsep=0pt,topsep=1pt,parsep=0pt}

\titleformat{\section}
{\normalsize\bfseries\color{navy}}
{}{0em}{}[\titlerule]
\titlespacing*{\section}{0pt}{4pt}{2pt}

\newcommand{\entry}[3]{
\textbf{#1}\hfill{\small #2}\\
\textit{#3}\vspace{-2pt}
}

\begin{document}

% HEADER
\begin{center}
{\LARGE\bfseries\color{navy} YOUR NAME}\\[-1pt]
\textbf{Your headline / titles}\\[2pt]
City, Country \quad | \quad your@email.com
\end{center}
\vspace{-5pt}

\section{PROFILE}
Write your profile summary here.

\section{EDUCATION}
\entry{University Name}
{2024--Present}
{Degree program}
\begin{itemize}
\item Relevant coursework and achievements.
\end{itemize}

\section{EXPERIENCE}
\entry{Role Title}
{2025--Present}
{Organization}
\begin{itemize}
\item Your achievement with quantified results.
\end{itemize}

\end{document}
`

export function LatexPdf() {
  const [latex, setLatex] = useState(DEFAULT_TEMPLATE)
  const [filename, setFilename] = useState('')
  const [compiling, setCompiling] = useState(false)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [pdfName, setPdfName] = useState('')
  const [errorText, setErrorText] = useState('')

  const handleCompile = async () => {
    if (!latex.trim()) {
      toast.error('Paste LaTeX code first')
      return
    }
    setCompiling(true)
    setErrorText('')
    setPdfUrl(null)
    try {
      const res = await api.compileLatex(latex, filename.trim())
      setPdfUrl(res.url)
      setPdfName(res.filename)
      toast.success('PDF compiled!')
      void notify('LaTeX PDF ready', res.filename)
    } catch (err: any) {
      setErrorText(err?.message || 'Compilation failed')
      toast.error('LaTeX compilation failed — see details below')
    } finally {
      setCompiling(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in">
      <div className="mb-2">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Code className="w-6 h-6 text-primary-600" />
          LaTeX to PDF
        </h1>
        <p className="text-gray-600 mt-1">
          Paste any LaTeX document and compile it to PDF instantly (Tectonic engine, packages auto-downloaded on first use).
        </p>
      </div>

      <div className="card p-5 space-y-4">
        <div>
          <label className="label">LaTeX code</label>
          <textarea
            value={latex}
            onChange={(e) => setLatex(e.target.value)}
            rows={24}
            spellCheck={false}
            placeholder="Paste your .tex document here…"
            className="input resize-y font-mono text-xs leading-relaxed"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-52">
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder="Output filename (optional), e.g. my-cv"
              className="input"
            />
          </div>
          <button
            onClick={handleCompile}
            disabled={compiling || !latex.trim()}
            className="btn-primary disabled:opacity-50 whitespace-nowrap"
          >
            {compiling ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Compiling…
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" />
                Compile PDF
              </>
            )}
          </button>
          {pdfUrl && (
            <a href={pdfUrl} download={pdfName} className="btn-secondary whitespace-nowrap">
              <Download className="w-4 h-4 mr-2" />
              Download PDF
            </a>
          )}
        </div>
      </div>

      {errorText && (
        <div className="card p-5 border-red-200">
          <h3 className="font-semibold text-red-700 mb-2">Compilation failed</h3>
          <pre className="text-xs text-red-700 whitespace-pre-wrap break-words max-h-72 overflow-y-auto">{errorText}</pre>
        </div>
      )}

      {pdfUrl && (
        <div className="card p-5 animate-in">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-900">{pdfName}</h3>
            <a href={pdfUrl} download={pdfName} className="text-sm text-primary-600 hover:underline font-medium">
              Download
            </a>
          </div>
          <iframe src={pdfUrl} title="LaTeX PDF preview" className="w-full rounded-lg border border-gray-200" style={{ height: 640 }} />
        </div>
      )}
    </div>
  )
}

export default LatexPdf
