import React, { useMemo, useState } from 'react';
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
  const visibleNavItems = useMemo(() => {
    return navItems.filter((item) => pagesByRole[user.role].includes(item.label));
  }, [user.role]);

  const currentNav = visibleNavItems.find((item) => item.label === currentPage) || visibleNavItems[0];

  // Mobile menu state
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen bg-upsBrown text-white">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 w-64 transform bg-upsBrown transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
      >
        <div className="flex items-center justify-between p-4 border-b border-upsGold">
          <div className="flex items-center space-x-2">
            <span className="text-2xl font-bold" style={{ color: '#ffb500' }}>RX</span>
            <span className="text-lg font-semibold">ResilienceX</span>
          </div>
          <button
            className="lg:hidden text-upsGold hover:text-white"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >✕</button>
        </div>
        <nav className="p-4">
          <ul className="space-y-2">
            {visibleNavItems.map((item) => {
              const isActive = currentPage === item.label;
              return (
                <li key={item.label}>
                  <button
                    type="button"
                    className={`w-full text-left px-3 py-2 rounded hover:bg-upsGold/20 ${isActive ? 'bg-upsGold/30 font-medium' : ''}`}
                    onClick={() => {
                      onPageChange(item.label);
                      setMobileOpen(false);
                    }}
                  >
                    {item.label === 'ImpactAnalysis' ? 'Impact analysis' : item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden lg:ml-64">
        {/* Topbar */}
        <header className="flex items-center justify-between bg-upsGold p-4">
          <div className="flex items-center space-x-2">
            <button
              className="lg:hidden text-upsBrown"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Open menu"
            >☰</button>
            <span className="font-semibold text-upsBrown">ResilienceX</span>
            <span className="text-sm text-upsBrown">/ {currentNav.label === 'ImpactAnalysis' ? 'Impact analysis' : currentNav.label}</span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1 bg-upsBrown/20 px-2 py-1 rounded">
              <span className="text-xs font-medium" style={{ color: '#ffb500' }}>
                {roleLabels[user.role]}
              </span>
              <strong>{user.name}</strong>
              <span className="text-xs text-gray-300">{user.email}</span>
            </div>
            <button
              type="button"
              className="bg-upsBrown text-white px-3 py-1 rounded hover:bg-upsBrown/80"
              onClick={onLogout}
            >
              Sign out
            </button>
          </div>
        </header>
        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6 bg-upsBrown/5 text-upsBrown">
          {children}
        </main>
      </div>
    </div>
  );
}
