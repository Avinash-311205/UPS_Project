import React, { useMemo, useState } from 'react'
import type { AuthUser } from '../auth/session'
import type { Page } from '../types'

interface AppLayoutProps {
  user: AuthUser
  currentPage: Page
  onPageChange: (page: Page) => void
  onLogout: () => void
  children: React.ReactNode
}

export default function AppLayout({
  user,
  currentPage,
  onPageChange,
  onLogout,
  children,
}: AppLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const visibleNavItems = useMemo(() => {
    const items = [
      { page: 'Overview' as Page, index: '01', label: 'Overview' },
      { page: 'Systems' as Page, index: '02', label: 'Systems' },
      { page: 'Dependencies' as Page, index: '03', label: 'Dependencies' },
      { page: 'Operations' as Page, index: '04', label: 'Operations' },
      { page: 'Incidents' as Page, index: '05', label: 'Incidents' },
      { page: 'ImpactAnalysis' as Page, index: '06', label: 'Impact Analysis' },
    ]
    if (user.accountType === 'Root') {
      items.push({ page: 'IamManagement' as Page, index: '07', label: 'IAM Workforce' })
    }
    return items
  }, [user.accountType])

  const currentNav = visibleNavItems.find((item) => item.page === currentPage) || visibleNavItems[0]

  function handleSelectPage(page: Page) {
    onPageChange(page)
    setMobileMenuOpen(false)
  }

  return (
    <div className="ed-shell">
      {/* Editorial Horizontal Header */}
      <header className="ed-header" role="banner">
        {/* Brand Lockup */}
        <div
          className="ed-brand"
          onClick={() => handleSelectPage('Overview')}
          title="ResilienceX Operational Intelligence"
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 4,
              background: '#FFD400',
              color: '#000000',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '14px',
              fontFamily: 'var(--ed-font-display)',
              letterSpacing: '-0.04em',
            }}
          >
            RX
          </div>
          <div style={{ lineHeight: 1.15 }}>
            <div style={{ fontFamily: 'var(--ed-font-display)', fontWeight: 800, fontSize: '17px', letterSpacing: '-0.02em', color: '#FFFFFF' }}>
              RESILIENCE<span style={{ color: '#FFD400' }}>X</span>
            </div>
            <div style={{ fontFamily: 'var(--ed-font-mono)', fontSize: '9px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#888888' }}>
              Operational Intelligence
            </div>
          </div>
        </div>

        {/* Minimal Horizontal Navigation Matrix (Desktop) */}
        <nav className="ed-nav-desktop" aria-label="Primary Navigation">
          <ul className="ed-nav-list">
            {visibleNavItems.map((item) => {
              const isActive = currentPage === item.page
              return (
                <li key={item.page} className="ed-nav-item">
                  <button
                    type="button"
                    className={`ed-nav-link ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectPage(item.page)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="ed-nav-index">{item.index}</span>
                    <span className="ed-nav-label">{item.label}</span>
                    {isActive && <span className="ed-nav-active-pip" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Utility / User Cluster */}
        <div className="ed-utilities">
          {/* User Account Role Pill */}
          <div className="ed-user-badge">
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                background: user.accountType === 'Root' ? '#FFD400' : '#222222',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: user.accountType === 'Root' ? '#000000' : '#FFD400',
                fontWeight: 800,
                fontSize: '11px',
                fontFamily: 'var(--ed-font-display)',
                border: user.accountType === 'Root' ? '1px solid #FFD400' : '1px solid #333333',
                boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
              }}
            >
              {user.name.charAt(0).toUpperCase()}
            </div>
            <span
              className={`ed-role-tag ${user.accountType === 'Root' ? 'root' : 'iam'}`}
            >
              {user.accountType === 'Root'
                ? 'ROOT'
                : user.roleCode === 'ADMIN'
                ? 'ADMIN'
                : user.roleCode === 'HUB_OPERATOR'
                ? 'HUB OPERATOR'
                : user.roleCode === 'SECURITY_MANAGER'
                ? 'SEC MANAGER'
                : 'UNASSIGNED'}
            </span>
            <span className="ed-user-name" title={user.email}>
              {user.name}
            </span>
          </div>

          {/* Signout Button */}
          <button
            type="button"
            className="ed-button ed-button-sm"
            onClick={onLogout}
            title="Sign out of current session"
            style={{ borderRadius: '6px', padding: '6px 12px', background: '#222222', color: '#FFFFFF', border: '1px solid #444444' }}
          >
            Sign Out
          </button>

          {/* Mobile Hamburger Trigger */}
          <button
            type="button"
            className="ed-mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? '✕ Close' : '☰ Menu'}
          </button>
        </div>
      </header>

      {/* Editorial Sub-bar: Breadcrumb & Contextual Monospace Track */}
      <div className="ed-subbar">
        <div className="ed-breadcrumbs">
          <span className="ed-crumb-prefix">ResilienceX</span>
          <span className="ed-crumb-divider">/</span>
          <span className="ed-crumb-section">Operational Intelligence</span>
          <span className="ed-crumb-divider">/</span>
          <span className="ed-crumb-current">
            {currentNav.label}
          </span>
        </div>
      </div>

      {/* Restrained Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="ed-mobile-drawer" role="dialog" aria-modal="true">
          <div className="ed-mobile-drawer-header">
            <span className="ed-brand-title">
              ResilienceX<span className="ed-brand-dot">.</span>
            </span>
            <button
              type="button"
              className="ed-button ed-button-sm"
              onClick={() => setMobileMenuOpen(false)}
            >
              ✕ Close
            </button>
          </div>

          <nav className="ed-mobile-nav">
            {visibleNavItems.map((item) => {
              const isActive = currentPage === item.page
              return (
                <button
                  key={item.page}
                  type="button"
                  className={`ed-mobile-nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelectPage(item.page)}
                >
                  <span className="ed-mobile-index">{item.index}</span>
                  <span className="ed-mobile-label">{item.label}</span>
                  {isActive && <span className="ed-mobile-active-marker">●</span>}
                </button>
              )
            })}
          </nav>

          <div className="ed-mobile-drawer-footer">
            <div className="ed-mobile-meta">
              <div>CLUSTER: US-EAST-01</div>
              <div>TENANT: {user.tenantId ? user.tenantId.slice(0, 16) + '...' : 'DEFAULT'}</div>
              <div>OPERATOR: {user.name} ({user.accountType === 'Root' ? 'Root' : user.roleName || user.roleCode || 'IAM'})</div>
            </div>
            <button
              type="button"
              className="ed-button ed-button-primary"
              style={{ width: '100%', marginTop: '16px' }}
              onClick={onLogout}
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Dynamic Editorial Workspace */}
      <main className="ed-workspace" role="main">
        {children}
      </main>
    </div>
  )
}
