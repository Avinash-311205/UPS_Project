import React from 'react';
import { clearSession, isUserRole, restoreSession, saveSession, roleLabels } from './auth/session';
import type { AuthUser } from './auth/session';
import type { FormEvent } from 'react';
import DashboardApp from './Dashboard';
import LoginPage from './pages/Login';
import { googleLogin, loginUser, registerUser } from './services/authApi';
import './App.css';

export default function App() {
  const [user, setUser] = React.useState<AuthUser | null>(restoreSession());
  const [isRegister, setIsRegister] = React.useState(false);
  const [username, setUsername] = React.useState('');
  const [role, setRole] = React.useState<AuthUser['role']>('operations-manager');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [successMessage, setSuccessMessage] = React.useState('');

  const completeLogin = React.useCallback((result: {
    id: number
    token: string
    email: string
    username: string
    role: string
    accountType?: number
    tenantId?: string | null
  }) => {
    const accountType = result.accountType === 1 ? 'Root' : result.accountType === 2 ? 'IAM' : null;
    if (!accountType || !isUserRole(result.role)) {
      throw new Error('Your account has an unsupported role. Contact your workspace administrator.');
    }

    const authUser: AuthUser = {
      id: String(result.id),
      employeeId: String(result.id),
      name: result.username,
      email: result.email,
      role: result.role,
      accountType,
      tenantId: result.tenantId,
    };
    saveSession(authUser, result.token);
    setUser(authUser);
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccessMessage('');
    setIsLoading(true);
    try {
      if (isRegister) {
        const response = await registerUser(username, email, password, role);
        if (!response.success || !response.data) {
          throw new Error(response.message || 'Access request could not be submitted.');
        }
        setIsRegister(false);
        setPassword('');
        setSuccessMessage(`Your ${roleLabels[role]} account is ready. Sign in with your new credentials.`);
        return;
      }

      const response = await loginUser(email, password);
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Sign in failed.');
      }
      completeLogin(response.data);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Authentication failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleToken = React.useCallback(async (credential: string) => {
    setError('');
    setIsLoading(true);
    try {
      const response = await googleLogin(credential);
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Google sign-in failed.');
      }
      completeLogin(response.data);
    } catch (googleError) {
      setError(googleError instanceof Error ? googleError.message : 'Google sign-in failed.');
    } finally {
      setIsLoading(false);
    }
  }, [completeLogin]);

  const signOut = () => {
    clearSession();
    setUser(null);
    setPassword('');
  };

  if (!user) {
    return (
      <LoginPage
        isRegister={isRegister}
        setIsRegister={setIsRegister}
        username={username}
        setUsername={setUsername}
        role={role}
        setRole={(nextRole) => {
          if (isUserRole(nextRole)) setRole(nextRole);
        }}
        email={email}
        password={password}
        showPassword={showPassword}
        isLoading={isLoading}
        error={error}
        successMessage={successMessage}
        setEmail={setEmail}
        setPassword={setPassword}
        setShowPassword={setShowPassword}
        setError={setError}
        setSuccessMessage={setSuccessMessage}
        onSubmit={handleSubmit}
        onGoogleToken={handleGoogleToken}
      />
    );
  }

  return <DashboardApp user={user} onLogout={signOut} />;
}
