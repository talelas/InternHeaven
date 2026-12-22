import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { Sidebar } from '@/components/Sidebar'
import { Header } from '@/components/Header'
import { Dashboard } from '@/pages/Dashboard'
import { JobInput } from '@/pages/JobInput'
import { ResearchView } from '@/pages/ResearchView'
import { CVPreview } from '@/pages/CVPreview'
import { Tracker } from '@/pages/Tracker'
import { Settings } from '@/pages/Settings'
import { JobSearch } from '@/pages/JobSearch'
import { QuickApply } from '@/pages/QuickApply'
import { LatexPdf } from '@/pages/LatexPdf'
import { Layout } from '@/components/Layout'

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/job-input" element={<JobInput />} />
          <Route path="/research/:jobId" element={<ResearchView />} />
          <Route path="/cv-preview/:jobId" element={<CVPreview />} />
          <Route path="/tracker" element={<Tracker />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/search" element={<JobSearch />} />
          <Route path="/quick-apply" element={<QuickApply />} />
          <Route path="/latex" element={<LatexPdf />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </div>
  )
}

export default App