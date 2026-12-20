import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { 
  Plus, Briefcase, ClipboardList, TrendingUp, Target, 
  Calendar, Building2, MapPin, Clock, ArrowRight,
  PlusCircle, Search, Filter, Download
} from 'lucide-react'
import { cn, formatRelativeTime, getStatusColor } from '@/lib/utils'
import { api } from '@/lib/api'

interface Application {
  id: string
  date_applied: string
  company: string
  role: string
  location: string
  status: string
  cv_path: string
  tech_stack: string
  response: string
}

interface Stats {
  total: number
  by_status: Record<string, number>
  this_week: number
  this_month: number
}

export function Dashboard() {
  const [stats, setStats] = useState<Stats>({
    total: 0,
    by_status: {},
    this_week: 0,
    this_month: 0
  })
  const [recentApps, setRecentApps] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadDashboardData()
  }, [])

  const loadDashboardData = async () => {
    try {
      const data = await api.getTracker()
      const apps: Application[] = (data.applications || []).map((a: any) => ({
        id: String(a.id ?? ''),
        date_applied: a.date_applied || '',
        company: a.company || '',
        role: a.role || '',
        location: a.location || '',
        status: a.status || 'Draft',
        cv_path: a.cv_path || '',
        tech_stack: Array.isArray(a.tech_stack) ? a.tech_stack.join(', ') : (a.tech_stack || ''),
        response: a.response || '',
      }))
      const s = data.stats || {}
      setStats({
        total: s.total ?? apps.length,
        by_status: s.by_status || {},
        this_week: s.this_week || 0,
        this_month: s.this_month || 0,
      })
      setRecentApps(apps.slice(0, 5))
    } catch (error) {
      console.error('Failed to load dashboard:', error)
    } finally {
      setLoading(false)
    }
  }

  const statusColors: Record<string, string> = {
    Applied: 'bg-blue-100 text-blue-800',
    Interview: 'bg-yellow-100 text-yellow-800',
    Offer: 'bg-green-100 text-green-800',
    Rejected: 'bg-red-100 text-red-800',
    Draft: 'bg-gray-100 text-gray-600',
  }

  const statCards = [
    { title: 'Total Applications', value: stats.total, icon: Briefcase, color: 'bg-blue-500', trend: `${stats.this_week} this week` },
    { title: 'This Week', value: stats.this_week, icon: Calendar, color: 'bg-green-500', trend: `${stats.this_month} this month` },
    { title: 'This Month', value: stats.this_month, icon: TrendingUp, color: 'bg-purple-500', trend: `${Object.keys(stats.by_status).length} active statuses` },
    { title: 'Interviews', value: stats.by_status.Interview || 0, icon: Target, color: 'bg-orange-500', trend: `${(stats.by_status.Applied || 0) + (stats.by_status.Interview || 0)} in progress` },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">
            {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'} —{' '}
            {stats.total} application{stats.total === 1 ? '' : 's'} tracked, {stats.this_week} this week
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/search" className="btn-secondary">
            Search Jobs
          </Link>
          <Link to="/job-input" className="btn-primary">
            <PlusCircle className="w-4 h-4" />
            Add Application
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {statCards.map((stat) => (
          <div key={stat.title} className="card p-6 card-hover">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{stat.value}</p>
                <p className="text-xs text-gray-500 mt-1">{stat.trend}</p>
              </div>
              <div className={`p-3 rounded-xl ${stat.color}`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Link to="/job-input" className="card p-6 card-hover border-2 border-dashed border-gray-300 hover:border-primary-400 hover:bg-primary-50 transition-all">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-primary-100 text-primary-600">
              <PlusCircle className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Add New Application</h3>
              <p className="text-sm text-gray-500">Paste a job URL or add manually</p>
            </div>
            <ArrowRight className="w-5 h-5 text-gray-400 ml-auto" />
          </div>
        </Link>
        <Link to="/tracker" className="card p-6 card-hover">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-green-100 text-green-600">
              <ClipboardList className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">View Tracker</h3>
              <p className="text-sm text-gray-500">Manage all applications</p>
            </div>
            <ArrowRight className="w-5 h-5 text-gray-400 ml-auto" />
          </div>
        </Link>
        <Link to="/job-input" className="card p-6 card-hover">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-purple-100 text-purple-600">
              <Search className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Research Company</h3>
              <p className="text-sm text-gray-500">Deep dive before applying</p>
            </div>
            <ArrowRight className="w-5 h-5 text-gray-400 ml-auto" />
          </div>
        </Link>
      </div>

      {/* Recent Applications */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-gray-900">Recent Applications</h2>
            <span className="badge badge-primary">{recentApps.length} recent</span>
          </div>
          <div className="flex items-center gap-2">
            <select className="input w-auto py-1.5 text-sm">
              <option>All Status</option>
              <option>Applied</option>
              <option>Interview</option>
              <option>Offer</option>
              <option>Rejected</option>
            </select>
            <button className="btn-secondary text-sm">
              <Download className="w-4 h-4 mr-1" />
              Export CSV
            </button>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="table w-full">
            <thead>
              <tr>
                <th>Company</th>
                <th>Role</th>
                <th>Location</th>
                <th>Status</th>
                <th>Applied</th>
                <th>Response</th>
                <th className="w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {recentApps.map((app) => (
                <tr key={app.id} className="hover:bg-gray-50">
                  <td>
                    <div>
                      <p className="font-medium text-gray-900">{app.company}</p>
                      <p className="text-sm text-gray-500">{app.role}</p>
                    </div>
                  </td>
                  <td className="hidden sm:table-cell">{app.location}</td>
                  <td>
                    <span className={`badge ${getStatusColor(app.status)}`}>
                      {app.status}
                    </span>
                  </td>
                  <td className="hidden md:table-cell">{formatRelativeTime(app.date_applied)}</td>
                  <td className="max-w-xs truncate text-gray-500 text-sm">{app.response || '—'}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-primary-600" title="View">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.992 7 1.724 4.057 1.332 7 9 7 1.724 4.057 1.332 7 9 7 4.477 0 8.268-2.943 9.992-7" />
                        </svg>
                      </button>
                      <button className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-green-600" title="Edit">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
