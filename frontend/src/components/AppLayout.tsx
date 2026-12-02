import React, { useMemo } from 'react';
import type { AuthUser } from '../auth/session';
import { roleLabels } from '../auth/session';
import type { Page } from '../types';
import { navItems, pagesByRole } from '../data/mockData';

interface AppLayoutProps {
  user: AuthUser;
  currentPage: Page;
  onPageChange: (page: Page) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export default function AppLayout({
  user,
  currentPage,
  onPageChange,
  onLogout,
  children,
}: AppLayoutProps) {
  const visibleNavItems = useMemo(
    () => navItems.filter((item) => pagesByRole[user.role].includes(item.label)),
    [user.role],
  );
  const currentNav = visibleNavItems.find((item) => item.label === currentPage) || visibleNavItems[0];

  return (
    <div className="workspace-shell">
      <header className="workspace-topbar">
        <div className="workspace-brand">
          <span className="workspace-brand-mark">RX</span>
          <span>ResilienceX</span>
          <span className="workspace-breadcrumb">
            / {currentNav.label === 'ImpactAnalysis' ? 'Impact analysis' : currentNav.label}
          </span>
        </div>
        <div className="workspace-account">
          <div className="workspace-user">
            <span className="workspace-role">{roleLabels[user.role]}</span>
            <strong>{user.name}</strong>
            <span className="workspace-email">{user.email}</span>
          </div>
          <button type="button" className="workspace-signout" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>

      <nav className="workspace-nav" aria-label="Main navigation">
        <ul className="workspace-nav-list">
          {visibleNavItems.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                className={`workspace-nav-button${currentPage === item.label ? ' active' : ''}`}
                aria-current={currentPage === item.label ? 'page' : undefined}
                onClick={() => onPageChange(item.label)}
              >
                {item.label === 'ImpactAnalysis' ? 'Impact analysis' : item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <main className="workspace-content">{children}</main>
    </div>
  );
}
