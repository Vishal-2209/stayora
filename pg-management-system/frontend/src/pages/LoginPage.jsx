import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/useAuthStore';
import api from '../services/api';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { setTokens, setUser } = useAuthStore();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // Signup never collects a username, so sign in with the email. The
      // backend accepts an email or a username in this same field.
      const res = await api.post('/login/', { username: email.trim(), password });
      setTokens(res.data.access, res.data.refresh);
      setUser(res.data.user);
      navigate('/dashboard');
    } catch (err) {
      if (err.response) {
        const data = err.response.data;
        if (data.detail) setError(data.detail);
        else if (typeof data === 'object') {
          const msgs = Object.entries(data)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
            .join('; ');
          setError(msgs || 'Invalid credentials');
        } else setError('Invalid email or password');
      } else if (err.request) {
        setError('Unable to reach the server. Check your connection and try again.');
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-[1.6rem] font-bold leading-tight tracking-[-0.03em] text-ink">
        Welcome back
      </h1>
      <p className="mt-1.5 text-sm text-gray-500">
        Sign in to your Stayora dashboard
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3"
        >
          <svg
            className="mt-0.5 h-4 w-4 shrink-0 text-red-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
          <p className="text-[13px] leading-snug text-red-700">{error}</p>
        </div>
      )}

      <form onSubmit={handleLogin} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-[13px] font-semibold text-gray-700"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoFocus
            className="field field-lg"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-[13px] font-semibold text-gray-700"
          >
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            className="field field-lg"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary btn-block mt-2">
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-500">
        New to Stayora?{' '}
        <button type="button" onClick={() => navigate('/signup')} className="link-brand">
          Create an account
        </button>
      </p>
    </div>
  );
};

export default LoginPage;
