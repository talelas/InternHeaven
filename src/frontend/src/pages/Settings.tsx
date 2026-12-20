import React, { useState, useEffect } from 'react'
import { 
  Save, Mail, Key, Database, Globe, 
  Shield, Bell, Palette, Download, Upload,
  Loader2, CheckCircle, AlertCircle, Trash2
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { api } from '@/lib/api'
import { toast } from 'react-hot-toast'

interface Config {
  serapi_key: string
  linkedin_cookie: string
  smtp_host: string
  smtp_port: number
  smtp_user: string
  smtp_pass: string
  from_email: string
  from_name: string
  open_code_path: string
  reference_log_path: string
  output_dir: string
  jobs_dir: string
  cv_template: string
  cover_letter_template: string
  default_language: string
  max_weekly_apps: number
}

export function Settings() {
  const [config, setConfig] = useState<Config>({
    serapi_key: '',
    linkedin_cookie: '',
    smtp_host: 'smtp.gmail.com',
    smtp_port: 587,
    smtp_user: '',
    smtp_pass: '',
    from_email: '',
    from_name: 'Talel Laarif',
    open_code_path: 'opencode',
    reference_log_path: 'C:\\Users\\HP\\Downloads\\cv things\\Nouveau dossier\\PROJECT_REFERENCE_LOG.md',
    output_dir: 'C:\\Users\\HP\\cv_applications\\pipeline\\app\\output',
    jobs_dir: 'C:\\Users\\HP\\cv_applications\\pipeline\\app\\jobs',
    cv_template: 'templates/cv.typ',
    cover_letter_template: 'templates/cover_letter.typ',
    default_language: 'en',
    max_weekly_apps: 0
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<'api' | 'email' | 'paths' | 'app' | 'advanced'>('api')
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string }>>({})
  const [testing, setTesting] = useState<string | null>(null)

  useEffect(() => {
    loadConfig()
  }, [])

  const loadConfig = async () => {
    try {
      const response = await api.getConfig()
      setConfig(response)
    } catch (error) {
      console.error('Failed to load config:', error)
      toast.error('Failed to load configuration')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await api.saveConfig(config)
      toast.success('Configuration saved successfully!')
    } catch (error) {
      console.error('Failed to save config:', error)
      toast.error('Failed to save configuration')
    } finally {
      setSaving(false)
    }
  }

  const testConnection = async (type: string) => {
    setTesting(type)
    setTestResults(prev => ({ ...prev, [type]: { success: false, message: 'Testing...' } }))
    
    try {
      let result: { success: boolean; message: string }
      
      switch (type) {
        case 'serpapi':
          // Test SerpAPI
          result = await testSerpApi()
          break
        case 'smtp':
          result = await testSmtp()
          break
        case 'opencode':
          result = await testOpenCode()
          break
        case 'reference':
          result = await testReferenceLog()
          break
        default:
          result = { success: false, message: 'Unknown test type' }
      }
      
      setTestResults(prev => ({ ...prev, [type]: result }))
      if (result.success) {
        toast.success(`${type.toUpperCase()} connection successful!`)
      } else {
        toast.error(`${type.toUpperCase()} test failed: ${result.message}`)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Test failed'
      setTestResults(prev => ({ ...prev, [type]: { success: false, message } }))
      toast.error(`Test failed: ${message}`)
    } finally {
      setTesting(null)
    }
  }

  const testSerpApi = async (): Promise<{ success: boolean; message: string }> => {
    // Test via the backend: calling serpapi.com directly from the browser
    // fails (CORS / "Failed to fetch"). The unsaved typed key is passed along
    // so Test works before Save too.
    const key = document.getElementById('serapi_key') as HTMLInputElement
    try {
      return await api.testSerpApi(key?.value || '')
    } catch (e) {
      return { success: false, message: `Connection failed: ${e}` }
    }
  }

  const testSmtp = async (): Promise<{ success: boolean; message: string }> => {
    try {
      const result = await api.testSmtp()
      return result
    } catch (e) {
      return { success: false, message: `SMTP test failed: ${e}` }
    }
  }

  const testOpenCode = async (): Promise<{ success: boolean; message: string }> => {
    try {
      const result = await api.testOpenCode()
      return result
    } catch (e) {
      return { success: false, message: `OpenCode test failed: ${e}` }
    }
  }

  const testReferenceLog = async (): Promise<{ success: boolean; message: string }> => {
    try {
      const result = await api.testReferenceLog()
      return result
    } catch (e) {
      return { success: false, message: `Reference log test failed: ${e}` }
    }
  }

  const tabs = [
    { id: 'api', label: 'API Keys', icon: Key },
    { id: 'email', label: 'Email (SMTP)', icon: Mail },
    { id: 'paths', label: 'Paths & Templates', icon: Database },
    { id: 'app', label: 'App Settings', icon: Globe },
    { id: 'advanced', label: 'Advanced', icon: Shield },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="text-gray-600 mt-1">Configure your CV Pipeline preferences</p>
        </div>
        <button onClick={handleSave} disabled={saving} className="btn-primary">
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Save Changes
            </>
          )}
        </button>
      </div>

      <div className="card">
        <div className="border-b border-gray-200">
          <nav className="flex gap-1 p-2" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === tab.id
                    ? 'bg-primary-50 text-primary-600 border-b-2 border-primary-600'
                    : 'text-gray-600 hover:bg-gray-50'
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

        <div className="p-6">
          {activeTab === 'api' && (
            <div className="space-y-6 max-w-2xl">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Key className="w-5 h-5 text-primary-600" />
                API Keys & External Services
              </h3>
              <p className="text-gray-600 mb-4">Configure API keys for external services used in research and job fetching.</p>

              <div className="space-y-4">
                <div>
                  <label className="label">SerpAPI Key</label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={config.serapi_key}
                      onChange={(e) => setConfig({...config, serapi_key: e.target.value})}
                      placeholder="Enter your SerpAPI key"
                      className="input flex-1"
                      id="serapi_key"
                    />
                    <button
                      onClick={() => testConnection('serpapi')}
                      disabled={testing === 'serpapi'}
                      className="btn-secondary whitespace-nowrap"
                    >
                      {testing === 'serpapi' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Test
                        </>
                      )}
                    </button>
                  </div>
                  {testResults.serpapi && (
                    <p className={`text-sm mt-1 ${testResults.serpapi.success ? 'text-green-600' : 'text-red-600'}`}>
                      {testResults.serpapi.message}
                    </p>
                  )}
                  <p className="text-sm text-gray-500 mt-1">Get your API key from <a href="https://serpapi.com" target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">serpapi.com</a></p>
                </div>

                <div>
                  <label className="label">LinkedIn Session Cookie (Optional)</label>
                  <input
                    type="password"
                    value={config.linkedin_cookie}
                    onChange={(e) => setConfig({...config, linkedin_cookie: e.target.value})}
                    placeholder="li_at cookie value from LinkedIn"
                    className="input"
                    id="linkedin_cookie"
                  />
                  <p className="text-sm text-gray-500 mt-1">Used for LinkedIn contact scraping. Get from browser dev tools after logging into LinkedIn.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'email' && (
            <div className="space-y-6 max-w-2xl">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Mail className="w-5 h-5 text-primary-600" />
                Email Configuration (Gmail SMTP)
              </h3>
              <p className="text-gray-600 mb-4">Configure Gmail SMTP for sending application emails. Use an App Password, not your regular password.</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label">SMTP Host</label>
                  <input
                    type="text"
                    value={config.smtp_host}
                    onChange={(e) => setConfig({...config, smtp_host: e.target.value})}
                    className="input"
                    placeholder="smtp.gmail.com"
                  />
                </div>
                <div>
                  <label className="label">SMTP Port</label>
                  <input
                    type="number"
                    value={config.smtp_port}
                    onChange={(e) => setConfig({...config, smtp_port: parseInt(e.target.value) || 587})}
                    className="input"
                    placeholder="587"
                  />
                </div>
                <div>
                  <label className="label">SMTP Username (Email)</label>
                  <input
                    type="email"
                    value={config.smtp_user}
                    onChange={(e) => setConfig({...config, smtp_user: e.target.value})}
                    className="input"
                    placeholder="your.email@gmail.com"
                  />
                </div>
                <div>
                  <label className="label">SMTP Password (App Password)</label>
                  <input
                    type="password"
                    value={config.smtp_pass}
                    onChange={(e) => setConfig({...config, smtp_pass: e.target.value})}
                    className="input"
                    placeholder="16-character app password"
                  />
                </div>
              </div>

              <div>
                <label className="label">From Name</label>
                <input
                  type="text"
                  value={config.from_name}
                  onChange={(e) => setConfig({...config, from_name: e.target.value})}
                  className="input"
                  placeholder="Talel Laarif"
                />
              </div>

              <div>
                <label className="label">From Email</label>
                <input
                  type="email"
                  value={config.from_email}
                  onChange={(e) => setConfig({...config, from_email: e.target.value})}
                  className="input"
                  placeholder="your.email@gmail.com"
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => testConnection('smtp')}
                  disabled={testing === 'smtp'}
                  className="btn-secondary"
                >
                  {testing === 'smtp' ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <>
                      <Mail className="w-4 h-4 mr-1" />
                      Test SMTP
                    </>
                  )}
                </button>
                {testResults.smtp && (
                  <span className={`text-sm ${testResults.smtp.success ? 'text-green-600' : 'text-red-600'}`}>
                    {testResults.smtp.message}
                  </span>
                )}
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-medium text-blue-900 mb-2">How to create a Gmail App Password:</h4>
                <ol className="list-decimal list-inside space-y-1 text-sm text-blue-800">
                  <li>Go to <a href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer" className="underline">Google Account Security</a></li>
                  <li>Enable 2-Step Verification if not already enabled</li>
                  <li>Search for "App passwords" and create a new one for "Mail"</li>
                  <li>Copy the 16-character password and paste it above</li>
                </ol>
              </div>
            </div>
          )}

          {activeTab === 'paths' && (
            <div className="space-y-6 max-w-2xl">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Database className="w-5 h-5 text-primary-600" />
                Paths & Templates
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="label">Reference Log Path</label>
                  <input
                    type="text"
                    value={config.reference_log_path}
                    onChange={(e) => setConfig({...config, reference_log_path: e.target.value})}
                    className="input font-mono text-sm"
                    placeholder="Path to PROJECT_REFERENCE_LOG.md"
                  />
                  <p className="text-sm text-gray-500 mt-1">Path to your reference knowledge base (PROJECT_REFERENCE_LOG.md)</p>
                </div>

                <div>
                  <label className="label">Output Directory</label>
                  <input
                    type="text"
                    value={config.output_dir}
                    onChange={(e) => setConfig({...config, output_dir: e.target.value})}
                    className="input font-mono text-sm"
                    placeholder="Output directory for generated CVs"
                  />
                </div>

                <div>
                  <label className="label">Jobs Workspace Directory</label>
                  <input
                    type="text"
                    value={config.jobs_dir}
                    onChange={(e) => setConfig({...config, jobs_dir: e.target.value})}
                    className="input font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="label">CV Template (Typst)</label>
                  <input
                    type="text"
                    value={config.cv_template}
                    onChange={(e) => setConfig({...config, cv_template: e.target.value})}
                    className="input"
                    placeholder="templates/cv.typ"
                  />
                </div>

                <div>
                  <label className="label">Cover Letter Template (Typst)</label>
                  <input
                    type="text"
                    value={config.cover_letter_template}
                    onChange={(e) => setConfig({...config, cover_letter_template: e.target.value})}
                    className="input"
                    placeholder="templates/cover_letter.typ"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'app' && (
            <div className="space-y-6 max-w-2xl">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Globe className="w-5 h-5 text-primary-600" />
                Application Settings
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label">Default Language</label>
                  <select
                    value={config.default_language}
                    onChange={(e) => setConfig({...config, default_language: e.target.value})}
                    className="input"
                  >
                    <option value="en">English</option>
                    <option value="fr">French</option>
                  </select>
                </div>

                <div>
                  <label className="label">Max Weekly Applications (0 = unlimited)</label>
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    value={config.max_weekly_apps}
                    onChange={(e) => setConfig({...config, max_weekly_apps: parseInt(e.target.value) || 0})}
                    className="input"
                  />
                  <p className="text-sm text-gray-500 mt-1">Set to 0 for no limit.</p>
                </div>

                <div>
                  <label className="label">OpenCode Path</label>
                  <input
                    type="text"
                    value={config.open_code_path}
                    onChange={(e) => setConfig({...config, open_code_path: e.target.value})}
                    className="input"
                    placeholder="opencode"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'advanced' && (
            <div className="space-y-6 max-w-2xl">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary-600" />
                Advanced Settings
              </h3>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <h4 className="font-medium text-gray-900">Auto-save Drafts</h4>
                    <p className="text-sm text-gray-500">Automatically save draft applications every 30 seconds</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" defaultChecked />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <h4 className="font-medium text-gray-900">Auto-backup Tracker</h4>
                    <p className="text-sm text-gray-500">Automatically backup tracker.xlsx to cloud storage</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                  </label>
                </div>

                <div className="border-t border-gray-200 pt-6">
                  <h4 className="font-medium text-gray-900 mb-4">Data Management</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <button className="btn-secondary">
                      <Download className="w-4 h-4 mr-2" />
                      Export Tracker (CSV)
                    </button>
                    <button className="btn-secondary">
                      <Upload className="w-4 h-4 mr-2" />
                      Import Tracker
                    </button>
                    <button className="btn-secondary text-red-600 hover:bg-red-50 border-red-200">
                      <Trash2 className="w-4 h-4 mr-2" />
                      Clear All Data
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Settings