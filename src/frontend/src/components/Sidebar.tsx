import React, { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '@/lib/api'
import {
  LayoutDashboard,
  Link2,
  Search,
  Send,
  Code,
  FileText,
  ClipboardList,
  Settings,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  FlaskConical,
  FolderOpen,
  Settings as SettingsIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface SidebarProps {
  onToggle?: () => void
  collapsed?: boolean
}

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard, badge: null },
  { name: 'Search Jobs', href: '/search', icon: Search, badge: null },
  { name: 'Quick Apply', href: '/quick-apply', icon: Send, badge: null },
  { name: 'LaTeX to PDF', href: '/latex', icon: Code, badge: null },
  { name: 'Add Job', href: '/job-input', icon: Link2, badge: null },
  { name: 'Applications', href: '/tracker', icon: ClipboardList, badge: null },
  { name: 'Settings', href: '/settings', icon: SettingsIcon, badge: null },
]

export function Sidebar({ onToggle, collapsed }: SidebarProps) {
  const location = useLocation()

  // Live weekly progress from the real tracker + config (refreshed on navigation).
  const [weekCount, setWeekCount] = useState(0)
  const [totalCount, setTotalCount] = useState(0)
  const [weekLimit, setWeekLimit] = useState(0) // 0 = unlimited

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [tracker, config] = await Promise.all([api.getTracker(), api.getConfig()])
        if (cancelled) return
        const s = tracker?.stats || {}
        setWeekCount(s.this_week || 0)
        setTotalCount(s.total ?? tracker?.applications?.length ?? 0)
        setWeekLimit(config?.max_weekly_apps || 0)
      } catch {
        // Keep last known values - the sidebar must never crash the app shell.
      }
    })()
    return () => { cancelled = true }
  }, [location.pathname])

  const pct = weekLimit > 0
    ? Math.min(100, Math.round((weekCount / weekLimit) * 100))
    : totalCount > 0
      ? Math.max(8, Math.round((weekCount / totalCount) * 100))
      : 0

  return (
    <aside className="flex flex-col h-full bg-white border-r border-gray-200">
      {/* Logo */}
      <div className={`flex items-center justify-between h-16 border-b border-gray-200 ${collapsed ? 'px-2' : 'px-4'}`}>
        <Link to="/" className="flex items-center gap-2" aria-label="Go to dashboard" title={collapsed ? 'CV Pipeline' : undefined}>
          <div className="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0014 7H7a2 2 0 01-2-2V5a2 2 0 012-2h10a2 2 0 012 2v12a2 2 0 01-2 2h-5.5" />
            </svg>
          </div>
          <span className={`font-semibold text-gray-900 text-lg ${collapsed ? 'md:hidden' : ''}`}>CV Pipeline</span>
        </Link>
        {onToggle && (
          <button
            onClick={onToggle}
            className="hidden md:flex p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 flex-shrink-0"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1" role="navigation" aria-label="Main navigation">
        {navigation.map((item) => {
          const isActive = location.pathname === item.href || 
            (item.href !== '/' && location.pathname.startsWith(item.href))
          
          return (
            <Link
              key={item.name}
              to={item.href}
              title={item.name}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${collapsed ? 'md:justify-center md:px-2' : ''}
                ${isActive
                  ? 'bg-primary-50 text-primary-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
              aria-current={isActive ? 'page' : undefined}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
              <span className={`font-medium ${collapsed ? 'md:hidden' : ''}`}>{item.name}</span>
              {item.badge && (
                <span className="ml-auto px-2 py-0.5 text-xs font-medium bg-primary-100 text-primary-700 rounded-full">
                  {item.badge}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Bottom section: live weekly progress (hidden in collapsed rail on desktop) */}
      <div className={`p-4 border-t border-gray-200 ${collapsed ? 'md:hidden' : ''}`}>
        <div className="p-3 rounded-lg bg-primary-50 border border-primary-200">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-primary-600 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3a4 4 0 00-4-4h-4a4 4 0 00-4 4v10a4 4 0 014 4h4a4 4 0 004-4V3z" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-medium text-primary-800">Weekly Progress</p>
              <p className="text-xs text-primary-600">
                {weekLimit > 0
                  ? `${weekCount} / ${weekLimit} applications`
                  : `${weekCount} application${weekCount === 1 ? '' : 's'} this week`}
              </p>
            </div>
          </div>
          <div className="mt-2 h-2 bg-primary-100 rounded-full overflow-hidden">
            <div className="h-full bg-primary-600 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-primary-600 mt-1 text-center">
            {weekLimit > 0 ? `${pct}% of weekly goal` : `${totalCount} total tracked`}
          </p>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar