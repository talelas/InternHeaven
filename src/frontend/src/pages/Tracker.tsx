import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  Plus, Search, Filter, Download, ChevronDown, 
  Edit, Trash2, Eye, Mail, Calendar, Building2,
  ArrowUpDown, CheckCircle, XCircle, Clock
} from 'lucide-react'
import { cn, formatDate, formatRelativeTime, getStatusColor, getStatusIcon } from '@/lib/utils'
import { api } from '@/lib/api'
import { notify } from '@/lib/notify'
import { toast } from 'react-hot-toast'

interface Application {
  id: string
  date_applied: string
  company: string
  role: string
  location: string
  url: string
  status: string
  cv_path: string
  cover_letter_path: string
  tech_stack: string
  team_info: string
  projects: string
  response: string
  sent_date: string
  response_date: string
  notes: string
  salary_min: string
  salary_max: string
  source: string
  referral: string
  priority: string
}

const STATUS_OPTIONS = ['Draft', 'Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn']
const SOURCE_OPTIONS = ['LinkedIn', 'Indeed', 'Welcome to the Jungle', 'Glassdoor', 'Company Site', 'Referral', 'Other']
const PRIORITY_OPTIONS = ['High', 'Medium', 'Low']

export function Tracker() {
  const navigate = useNavigate()
  const [applications, setApplications] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [sourceFilter, setSourceFilter] = useState('All')
  const [sortConfig, setSortConfig] = useState<{key: string, direction: 'asc' | 'desc'}>({key: 'date_applied', direction: 'desc'})
  const [showModal, setShowModal] = useState(false)
  const [editingApp, setEditingApp] = useState<any>(null)
  const [selectedApps, setSelectedApps] = useState<string[]>([])
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')

  useEffect(() => {
    loadApplications()
  }, [])

  const loadApplications = async () => {
    setLoading(true)
    try {
      const data = await api.getTracker()
      const apps = (data.applications || []).map((a: any) => ({
        ...a,
        id: String(a.id ?? ''),
        company: a.company || '',
        role: a.role || '',
        location: a.location || '',
        status: a.status || 'Draft',
        date_applied: a.date_applied || '',
        response: a.response || '',
        source: a.source || '',
        priority: a.priority || 'Medium',
        tech_stack: Array.isArray(a.tech_stack) ? a.tech_stack.join(', ') : (a.tech_stack || ''),
      }))
      setApplications(apps)
    } catch (error) {
      console.error('Failed to load applications:', error)
      toast.error('Failed to load applications')
    } finally {
      setLoading(false)
    }
  }

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }))
  }

  const sortedApps = [...applications].sort((a, b) => {
    const aVal = a[sortConfig.key]
    const bVal = b[sortConfig.key]
    if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
    if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
    return 0
  })

  const filteredApps = applications.filter(app => {
    const matchesSearch = app.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.location.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'All' || app.status === statusFilter
    const matchesSource = sourceFilter === 'All' || app.source === sourceFilter
    return matchesSearch && matchesStatus && matchesSource
  })

  const handleStatusChange = async (id: string, status: string) => {
    try {
      // Update via tracker
      await api.updateApplicationStatus(id, status)
      setApplications(prev => prev.map(app => app.id === id ? {...app, status} : app))
      toast.success(`Status updated to ${status}`)
    } catch (error) {
      toast.error('Failed to update status')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this application?')) return
    // Implement delete
    setApplications(prev => prev.filter(app => app.id !== id))
    toast.success('Application deleted')
  }

  const handleExport = async () => {
    try {
      await api.exportTrackerCsv()
      toast.success('Exported to CSV')
      void notify('Export complete', 'Tracker exported to CSV.')
    } catch (error) {
      toast.error('Export failed')
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Applied': return '📤'
      case 'Interview': return '🎯'
      case 'Offer': return '🎉'
      case 'Rejected': return '❌'
      case 'Withdrawn': return '↩️'
      case 'Draft': return '📝'
      default: return '📄'
    }
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      Applied: 'bg-blue-100 text-blue-800',
      Interview: 'bg-yellow-100 text-yellow-800',
      Offer: 'bg-green-100 text-green-800',
      Rejected: 'bg-red-100 text-red-800',
      Withdrawn: 'bg-gray-100 text-gray-600',
      Draft: 'bg-gray-100 text-gray-600',
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const formatRelativeTime = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = Date.now() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    if (days === 0) return 'Today'
    if (days === 1) return 'Yesterday'
    if (days < 7) return `${days}d ago`
    if (days < 30) return `${Math.floor(days/7)}w ago`
    return date.toLocaleDateString()
  }

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Application Tracker</h1>
          <p className="text-gray-600 mt-1">Manage and track all your internship applications</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary">
            <Plus className="w-4 h-4 mr-2" />
            Add Application
          </button>
          <button onClick={handleExport} className="btn-secondary">
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total', value: applications.length, color: 'bg-blue-500' },
          { label: 'This Week', value: 4, color: 'bg-green-500' },
          { label: 'Interviews', value: applications.filter(a => a.status === 'Interview').length, color: 'bg-orange-500' },
          { label: 'Offers', value: applications.filter(a => a.status === 'Offer').length, color: 'bg-purple-500' },
        ].map((stat, i) => (
          <div key={i} className="card p-4 card-hover">
            <p className="text-sm font-medium text-gray-600">{stat.label}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="card p-4 mb-6">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="label">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search company, role, location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input pl-10"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input w-36"
            >
              <option value="All">All Status</option>
              {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="input w-36"
            >
              <option value="All">All Sources</option>
              {SOURCE_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              value={`${sortConfig.key},${sortConfig.direction}`}
              onChange={(e) => {
                const [key, direction] = e.target.value.split(',')
                setSortConfig({ key, direction: direction as 'asc' | 'desc' })
              }}
              className="input w-40"
            >
              <option value="date_applied,desc">Date ↓</option>
              <option value="date_applied,asc">Date ↑</option>
              <option value="company,asc">Company A-Z</option>
              <option value="company,desc">Company Z-A</option>
              <option value="status,asc">Status A-Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Applications Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table w-full">
            <thead>
              <tr>
                {[
                  { key: 'company', label: 'Company' },
                  { key: 'role', label: 'Role' },
                  { key: 'location', label: 'Location' },
                  { key: 'status', label: 'Status' },
                  { key: 'date_applied', label: 'Applied', sortable: true },
                  { key: 'response', label: 'Response' },
                  { key: 'source', label: 'Source' },
                  { key: 'priority', label: 'Priority' },
                  { key: 'actions', label: '' }
                ].map((col) => (
                  <th key={col.key} className="cursor-pointer hover:bg-gray-50" 
                    onClick={() => col.sortable && handleSort(col.key)}>
                    <div className="flex items-center gap-1">
                      {col.label}
                      {col.sortable && (
                        <ArrowUpDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredApps.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-gray-500">
                    No applications found. <button className="text-primary-600 hover:underline ml-2" onClick={() => navigate('/job-input')}>Add your first application</button>
                  </td>
                </tr>
              ) : (
                filteredApps.map((app) => (
                  <tr key={app.id} className="hover:bg-gray-50">
                    <td className="font-medium text-gray-900">{app.company}</td>
                    <td>{app.role}</td>
                    <td className="hidden md:table-cell">{app.location}</td>
                    <td>
                      <span className={`badge ${getStatusColor(app.status)}`}>
                        {getStatusIcon(app.status)} {app.status}
                      </span>
                      <select
                        value={app.status}
                        onChange={(e) => handleStatusChange(app.id, e.target.value)}
                        className="input mt-1 py-1 text-xs w-32"
                        title="Update status"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="hidden md:table-cell">
                      <span className="text-sm text-gray-500">
                        {formatDate(app.date_applied)} ({formatRelativeTime(app.date_applied)})
                      </span>
                    </td>
                    <td className="max-w-xs truncate text-gray-500 text-sm">{app.response || '—'}</td>
                    <td className="hidden sm:table-cell">
                      <span className="badge badge-gray">{app.source}</span>
                    </td>
                    <td>
                      <span className={`badge ${app.priority === 'High' ? 'badge-danger' : app.priority === 'Medium' ? 'badge-warning' : 'badge-success'}`}>
                        {app.priority}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <button className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-primary-600" title="View">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.992 7 1.724 4.057 1.332 7 9 7 1.724 4.057 1.332 7 9 7 4.477 0 8.268-2.943 9.992-7" />
                          </svg>
                        </button>
                        <button className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-green-600" title="Update Status" onClick={() => setEditingApp(app)}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-red-600" title="Delete" onClick={() => handleDelete(app.id)}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3H4a1 1 0 00-1 1v3a1 1 0 001 1h16a1 1 0 001-1v-3a1 1 0 00-1-1h-4a1 1 0 00-1 1v-3a1 1 0 00-1-1H5a1 1 0 00-1 1z" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200">
          <p className="text-sm text-gray-600">
            Showing {Math.min(1, filteredApps.length)}-{Math.min(10, filteredApps.length)} of {applications.length} applications
          </p>
          <div className="flex gap-2">
            <button className="btn-secondary text-sm px-3 py-1" disabled>Previous</button>
            <button className="btn-secondary text-sm px-3 py-1" disabled>Next</button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Tracker
