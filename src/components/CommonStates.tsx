import React from 'react'

export function LoadingSpinner({ label = 'Loading telemetry...' }: { label?: string }) {
  return (
    <div className="cc-loading">
      <svg
        style={{
          width: 20,
          height: 20,
          animation: 'spin 1s linear infinite',
          color: 'var(--ed-indigo-text)',
        }}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="3"
          strokeOpacity="0.2"
        />
        <path
          d="M12 2a10 10 0 0 1 10 10"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
      <span>{label}</span>
    </div>
  )
}

export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string
  onDismiss?: () => void
}) {
  return (
    <div className="cc-error-banner">
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 22,
            height: 22,
            borderRadius: '50%',
            background: 'rgba(239, 68, 68, 0.25)',
            color: '#FCA5A5',
            fontWeight: 700,
            fontSize: '12px',
          }}
        >
          !
        </span>
        <span style={{ fontWeight: 600 }}>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="cc-button cc-button-sm cc-button-danger"
          style={{ padding: '4px 10px', borderRadius: '6px' }}
        >
          Dismiss
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="cc-empty-state">
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 16px auto',
          color: 'var(--ed-text-muted)',
        }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      </div>
      <div className="cc-empty-title">{title}</div>
      <p className="cc-empty-desc">{description}</p>
      {action && <div>{action}</div>}
    </div>
  )
}
