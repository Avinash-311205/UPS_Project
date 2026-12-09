import React, { useMemo, useState } from 'react'
import type { AuthUser } from '../auth/session'
import { roleLabels } from '../auth/session'
import type { Page } from '../types'
import { navItems, pagesByRole } from '../data/navigation'
import Icon from './Icon'
import WebsiteChatbot from './WebsiteChatbot'
import type { ContinuityApproval } from '../lib/workflow'

interface AppLayoutProps {
  user: AuthUser
  currentPage: Page
  onPageChange: (page: Page) => void
  onLogout: () => void
  continuityApproval: ContinuityApproval
  children: React.ReactNode
}

export default function AppLayout({
  user,
  currentPage,
  onPageChange,
  onLogout,
  continuityApproval,
  children,
}: AppLayoutProps) {
  const visibleNavItems = useMemo(
    () => navItems.filter((item) => pagesByRole[user.role].includes(item.label)),
    [user.role],
  )
  const navGroups = useMemo(() => {
    const groups: { label: string; items: typeof visibleNavItems }[] = []
    for (const item of visibleNavItems) {
      let group = groups.find((candidate) => candidate.label === item.group)
      if (!group) {
        group = { label: item.group, items: [] }
        groups.push(group)
      }
      group.items.push(item)
    }
    return groups
  }, [visibleNavItems])
  const currentNav = visibleNavItems.find((item) => item.label === currentPage) || visibleNavItems[0]
  const userInitials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
  const [currentDate] = useState(() => new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date()))
  const continuityStatusLabel = continuityApproval === 'approved'
    ? 'Accepted'
    : continuityApproval === 'declined' ? 'Rejected' : 'Awaiting decision'

  return (
    <div className="rx-shell">
      <aside className="rx-sidebar">
        <div className="rx-brand">
          <span className="rx-brand-mark" aria-hidden="true">
            <img src="/remove-bg-preview.png" alt="" />
          </span>
          <span className="rx-brand-copy">
            <strong>Resilience<span>X</span></strong>
            <small>LOGISTICS CONTINUITY</small>
          </span>
        </div>

        <nav className="rx-primary-nav" aria-label="Primary navigation">
          {navGroups.map((group) => (
            <section className="rx-nav-group" key={group.label}>
              <h2>{group.label}</h2>
              <ul>
                {group.items.map((item) => {
                  const label = item.label === 'ImpactAnalysis' ? 'Impact analysis' : item.label
                  const active = currentPage === item.label
                  return (
                    <li key={item.label}>
                      <button
                        type="button"
                        className={`rx-nav-link${active ? ' is-active' : ''}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onPageChange(item.label)}
                      >
                        <Icon name={item.icon} size={18} />
                        <span>{label}</span>
                        {active && <span className="rx-nav-indicator" aria-hidden="true" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </nav>

        <div className="rx-sidebar-bottom">
          <div className="rx-sidebar-note">
            <span className="rx-note-icon"><Icon name="shield" size={16} /></span>
            <span><strong>Continuity workspace</strong><small>Role-based access enabled</small></span>
          </div>
          <div className="rx-profile">
            <span className="rx-avatar">{userInitials || 'RX'}</span>
            <span className="rx-profile-copy">
              <strong>{user.name}</strong>
              <small>{roleLabels[user.role]}</small>
            </span>
          </div>
        </div>
      </aside>

      <div className="rx-main">
        <header className="rx-topbar">
          <div className="rx-topbar-context">
            <span className="rx-breadcrumb">RESILIENCEX <span>/</span> OPERATIONS</span>
            <span className="rx-context-page">{currentNav?.label === 'ImpactAnalysis' ? 'Impact analysis' : currentNav?.label}</span>
          </div>
          <div className="rx-topbar-actions">
            <span className="rx-date">{currentDate}</span>
            <span
              className={`rx-continuity-status is-${continuityApproval}`}
              aria-label={`Continuity process: ${continuityStatusLabel}`}
              aria-live="polite"
            >
              Continuity: <strong>{continuityStatusLabel}</strong>
            </span>
            <span className="rx-role-chip"><span className="rx-role-dot" />{roleLabels[user.role]}</span>
            <button type="button" className="rx-signout" onClick={onLogout}>
              Sign out <Icon name="logout" size={16} />
            </button>
          </div>
        </header>

        <main className="rx-content">{children}</main>
        <footer className="rx-footer">
          <span>RESILIENCEX <span>·</span> LOGISTICS CONTINUITY</span>
          <span>Role-scoped operational workspace</span>
        </footer>
      </div>
      <WebsiteChatbot role={user.role} />
    </div>
  )
}
