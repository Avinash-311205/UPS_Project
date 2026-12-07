import React, { useState } from 'react';
import { loginUser, registerUser } from '../services/authApi';
import type { AuthUser } from '../auth/session';
import { saveSession } from '../auth/session';

export default function LoginPage({
  onLoginSuccess,
}: {
  onLoginSuccess: (user: AuthUser) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isRegister) {
        const res = await registerUser('', email, password, 'operations-manager');
        if (!res.success) throw new Error(res.message || 'Register failed');
        setIsRegister(false);
        setPassword('');
      } else {
        const res = await loginUser(email, password);
        if (!res.success) throw new Error(res.message || 'Login failed');
        const token = res.data!.token;
        const user = {
          id: res.data!.email,
          employeeId: res.data!.email,
          name: res.data!.username || res.data!.email.split('@')[0],
          email: res.data!.email,
          role: res.data!.role as AuthUser['role'],
          accountType: res.data!.accountType === 1 ? 'Root' : 'IAM',
          tenantId: null,
        } as AuthUser;
        saveSession(user, token);
        onLoginSuccess(user);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white shadow-md rounded-lg p-8 w-full max-w-md">
        <h2 className="text-2xl font-bold text-center mb-6">Welcome</h2>
        {error && <div className="text-red-600 mb-4 text-center">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 text-white py-2 rounded hover:bg-indigo-700 transition"
          >
            {loading ? 'Processing…' : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>
        <div className="text-center mt-4">
          {isRegister ? (
            <span>
              Already have an account?{' '}
              <button onClick={() => setIsRegister(false)} className="text-indigo-600 underline">
                Sign In
              </button>
            </span>
          ) : (
            <span>
              No account?{' '}
              <button onClick={() => setIsRegister(true)} className="text-indigo-600 underline">
                Register
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
