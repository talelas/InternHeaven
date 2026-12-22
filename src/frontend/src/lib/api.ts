// HTTP client for the CV Pipeline FastAPI backend (app/python/server.py).
// Replaces the former Tauri `invoke` calls so the app runs as a plain web app.
// Relative URLs work in both modes: Vite dev proxy (:5173 -> :8000) and
// single-process serving (FastAPI serves dist/ + API on :8000).

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const body = await res.json()
      if (body?.detail) detail = body.detail
    } catch {
      // keep default message
    }
    throw new Error(detail)
  }
  return res.json() as Promise<T>
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body) })
}

export interface TestResult {
  success: boolean
  message: string
}

export const api = {
  getConfig: () => request<any>('/api/config'),
  saveConfig: (config: unknown) => post<any>('/api/config', { config }),

  fetchJob: (url: string) => post<any>('/api/fetch_job', { url }),
  saveApplication: (record: unknown) => post<any>('/api/save_application', { record }),
  updateApplicationStatus: (id: string, status: string) =>
    post<any>('/api/update_application_status', { id, status }),
  exportTrackerCsv: () => post<any>('/api/export_tracker_csv', {}),
  getTracker: () => request<any>('/api/tracker'),

  researchCompany: (company: string, jobDetailsJson = '') =>
    post<any>('/api/research_company', { company, job_details_json: jobDetailsJson }),

  searchJobs: (q: string, location = '') =>
    post<any>('/api/search_jobs', { q, location }),

  tailorCv: (request: unknown) => post<any>('/api/tailor_cv', { request }),

  askOpencode: (request: unknown) => post<any>('/api/ask_opencode', { request }),

  // Returns the download URL of the generated PDF.
  generatePdf: async (args: {
    cv_data: string
    cover_letter?: string | null
    output_path: string
  }): Promise<string> => {
    const result = await post<{ url: string }>('/api/generate_pdf', args)
    return result.url
  },

  // Returns the download URL of the generated cover-letter PDF.
  generateCoverLetterPdf: async (coverLetter: string): Promise<string> => {
    const result = await post<{ url: string }>('/api/generate_cover_letter', { cover_letter: coverLetter })
    return result.url
  },

  compileLatex: (latex: string, filename = '') =>
    post<{ url: string; filename: string }>('/api/compile_latex', { latex, filename }),

  findEmail: (name: string, company = '') =>
    post<any>('/api/find_email', { name, company }),

  sendEmail: (request: unknown) => post<any>('/api/send_email', { request }),

  // Multipart quick-apply: message + uploaded CV (+ optional cover letter).
  // Sends via SMTP and saves the application to the tracker server-side.
  sendQuickApply: async (form: FormData): Promise<any> => {
    const res = await fetch('/api/quick_apply', { method: 'POST', body: form })
    if (!res.ok) {
      let detail = `Request failed (${res.status})`
      try {
        const body = await res.json()
        if (body?.detail) detail = body.detail
      } catch {
        // keep default message
      }
      throw new Error(detail)
    }
    return res.json()
  },

  testSmtp: () => post<TestResult>('/api/test_smtp', {}),
  testSerpApi: (apiKey = '') => post<TestResult>('/api/test_serpapi', { api_key: apiKey }),
  testOpenCode: () => post<TestResult>('/api/test_opencode', {}),
  testReferenceLog: () => post<TestResult>('/api/test_reference_log', {}),

  // Server-side Windows toast (also fires when the browser is closed,
  // because the backend emits toasts on its own for key events).
  notify: (title: string, body = '') =>
    post<any>('/api/notify', { title, body }).catch(() => undefined),
}
