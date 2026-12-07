import React from 'react';
import type { AuthUser } from '../auth/session';

interface RoleBasedLayoutProps {
  user: AuthUser;
  onLogout: () => void;
  children: React.ReactNode;
}

export default function RoleBasedLayout({ user, onLogout, children }: RoleBasedLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-800 font-sans">
      {/* Header */}
      <header className="bg-white shadow p-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-indigo-600">My Platform</h1>
        <div className="flex items-center space-x-4">
          <span className="px-2 py-1 bg-indigo-100 text-indigo-800 rounded text-sm font-medium">
            {user.accountType ? String(user.accountType).toUpperCase() : 'UNKNOWN'}
          </span>
            {/* Debug */}
            {(() => { console.log('User:', user); return null; })()}
          <button
            onClick={onLogout}
            className="text-sm text-gray-600 hover:text-indigo-600"
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="flex-1 container mx-auto p-6">
        {children}
      </main>
      <footer className="bg-white text-center p-4 text-xs text-gray-400">
        © 2026 My Platform. All rights reserved.
      </footer>
    </div>
  );
}
