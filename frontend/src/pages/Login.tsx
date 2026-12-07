import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string
            callback: (response: { credential: string }) => void
          }) => void
          renderButton: (
            parent: HTMLElement,
            options: { theme: 'outline'; size: 'large'; text: 'continue_with'; width: number },
          ) => void
        }
      }
    }
  }
}

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
const googleScriptUrl = 'https://accounts.google.com/gsi/client'

export default function LoginPage({
  isRegister,
  setIsRegister,
  username,
  setUsername,
  role,
  setRole,
  email,
  password,
  showPassword,
  isLoading,
  error,
  successMessage,
  setEmail,
  setPassword,
  setShowPassword,
  setError,
  setSuccessMessage,
  onSubmit,
  onGoogleToken,
}: {
  isRegister: boolean
  setIsRegister: (value: boolean) => void
  username: string
  setUsername: (value: string) => void
  role: string
  setRole: (value: string) => void
  email: string
  password: string
  showPassword: boolean
  isLoading: boolean
  error: string
  successMessage: string
  setEmail: (value: string) => void
  setPassword: (value: string) => void
  setShowPassword: (value: boolean) => void
  setError: (value: string) => void
  setSuccessMessage: (value: string) => void
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onGoogleToken: (credential: string) => void
}) {
  const googleButtonRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isRegister || !googleClientId) return

    let cancelled = false
    const renderGoogleButton = () => {
      const google = window.google
      const button = googleButtonRef.current
      if (cancelled || !google || !button) return

      google.accounts.id.initialize({
        client_id: googleClientId,
        callback: ({ credential }) => onGoogleToken(credential),
      })
      const buttonWidth = Math.max(240, Math.min(button.clientWidth || 360, 360))
      google.accounts.id.renderButton(button, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        width: buttonWidth,
      })
    }

    if (window.google) {
      renderGoogleButton()
    } else {
      let script = document.querySelector<HTMLScriptElement>(`script[src="${googleScriptUrl}"]`)
      if (!script) {
        script = document.createElement('script')
        script.src = googleScriptUrl
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
      script.addEventListener('load', renderGoogleButton, { once: true })
      script.addEventListener('error', () => {
        if (!cancelled) setError('Google sign-in could not be loaded. Please use email and password.')
      }, { once: true })
    }

    return () => {
      cancelled = true
    }
  }, [isRegister, onGoogleToken, setError])

  const changeMode = (register: boolean) => {
    setIsRegister(register)
    setPassword('')
    setError('')
    setSuccessMessage('')
  }

  return (
    <main className="auth-screen">
      <div className="auth-layout">
        <section className="auth-story" aria-label="ResilienceX logistics continuity platform">
          <header className="auth-wordmark" aria-label="ResilienceX">
            <span className="auth-wordmark-mark"><img src="/remove-bg-preview.png" alt="" /></span>
            <span>Resilience<span className="auth-wordmark-accent">X</span></span>
          </header>
          <div className="auth-story-content">
            <span className="auth-story-kicker"><span /> LOGISTICS RESILIENCE PLATFORM</span>
            <h1>Keep every<br /><span>shipment moving.</span></h1>
            <p>
              One coordinated workspace to detect disruption, understand operational impact,
              and keep essential logistics moving through recovery.
            </p>
            <div className="auth-network-panel" aria-label="Core logistics systems: TMS, WMS, EDI, Telematics, and YMS">
              <div className="auth-network-heading">
                <span>CONNECTED OPERATIONS</span>
                <span>5 CORE SYSTEMS</span>
              </div>
              <div className="auth-system-list">
                <span><i>T</i>TMS</span>
                <span><i>W</i>WMS</span>
                <span><i>E</i>EDI</span>
                <span><i>V</i>Telematics</span>
                <span><i>Y</i>YMS</span>
              </div>
              <div className="auth-network-flow">
                <span>DETECT</span><b /><span>ASSESS</span><b /><span>CONTINUE</span><b /><span>RECOVER</span>
              </div>
            </div>
          </div>
          <div className="auth-story-footer">
            <span className="auth-security-mark"><span /> ROLE-BASED OPERATIONAL ACCESS</span>
            <span>Built for disruption. Designed for continuity.</span>
          </div>
        </section>

        <section className="auth-access">
          <div className="auth-access-heading">
            <span>WORKSPACE ACCESS</span>
            <p>Sign in to your operations workspace</p>
          </div>
          <section className="login-card" aria-labelledby="auth-heading">
        <div className="auth-mode-switch" role="tablist" aria-label="Account access">
          <button
            type="button"
            role="tab"
            aria-selected={!isRegister}
            className={`auth-mode-tab ${!isRegister ? 'active' : ''}`}
            onClick={() => changeMode(false)}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            className={`auth-mode-tab ${isRegister ? 'active' : ''}`}
            onClick={() => changeMode(true)}
          >
            Request access
          </button>
        </div>

        <div className="login-heading">
          <h1 id="auth-heading">{isRegister ? 'Create your account' : 'Sign in'}</h1>
          <p>{isRegister ? 'Request access to your ResilienceX workspace.' : 'Sign in to continue to your workspace.'}</p>
        </div>

        {!isRegister && (
          <>
            <div className="google-signin">
              {googleClientId ? (
                <div className="google-button-container" ref={googleButtonRef} />
              ) : (
                <>
                  <button type="button" className="google-button" disabled aria-label="Google sign-in setup required">
                    <span className="google-g" aria-hidden="true">G</span>
                    Continue with Google
                  </button>
                  <span className="google-setup-hint">Google sign-in needs a configured OAuth client ID.</span>
                </>
              )}
            </div>
            <div className="auth-divider"><span>or continue with email</span></div>
          </>
        )}

        <form className="login-form" onSubmit={onSubmit}>
          {isRegister && (
            <>
              <label htmlFor="register-role">Role</label>
              <select
                id="register-role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                required
              >
                <option value="operations-manager">Operations Manager</option>
                <option value="security-admin">IT/Security Administrator</option>
                <option value="hub-operator">Hub Operator</option>
              </select>
              <label htmlFor="register-username">Username</label>
              <input
                id="register-username"
                autoComplete="username"
                maxLength={50}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Up to 50 characters"
                required
              />
            </>
          )}

          <label htmlFor="login-email">{isRegister ? 'Email' : 'Username or email'}</label>
          <input
            id="login-email"
            type={isRegister ? 'email' : 'text'}
            autoComplete={isRegister ? 'email' : 'username'}
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={isRegister ? 'you@example.com' : 'Enter your username or email'}
            required
          />

          <div className="password-label-row">
            <label htmlFor="login-password">Password</label>
            <button
              type="button"
              className="text-button password-toggle-inline"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            minLength={isRegister ? 8 : undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
            required
          />

          {successMessage && <div className="auth-success" role="status">{successMessage}</div>}
          {error && <div className="auth-error" role="alert">{error}</div>}

          <button type="submit" className="button button-primary auth-submit" disabled={isLoading}>
            {isLoading ? 'Please wait…' : (isRegister ? 'Request access' : 'Sign in')}
          </button>
        </form>

        <p className="auth-footer">
          {isRegister ? 'Already have an account?' : 'New to ResilienceX?'}{' '}
          <button type="button" className="auth-footer-link" onClick={() => changeMode(!isRegister)}>
            {isRegister ? 'Sign in' : 'Request access'}
          </button>
        </p>
          </section>
          <p className="auth-caption">Protected access for logistics continuity teams.</p>
        </section>
      </div>
    </main>
  )
}
