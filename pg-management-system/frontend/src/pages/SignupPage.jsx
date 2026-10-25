import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/useAuthStore';
import api from '../services/api';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 45;

const EYE = [
  'M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z',
  'M15 12a3 3 0 11-6 0 3 3 0 016 0z',
];
const EYE_OFF = [
  'M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.774 3.162 10.066 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65',
  'M9.879 7.582A2.25 2.25 0 0111.815 10.5a19.664 19.664 0 00-1.706 1.436',
];

/**
 * Password box with a show/hide toggle docked inside its right padding.
 *
 * Both password fields use this so they can never drift apart in height,
 * focus style or toggle placement. `status` is rendered straight under the
 * field, which is where the confirm field's match line belongs; keeping it
 * inside the component means the wrapper, the field and the message stay
 * one block instead of three siblings the caller has to space correctly.
 */
const PasswordInput = ({
  id,
  label,
  placeholder,
  value,
  onChange,
  autoComplete,
  inputRef,
  status,
  required = true,
  disabled = false,
}) => {
  const [show, setShow] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-gray-700">
        {label}
      </label>
      <div className="field-wrap">
        <input
          id={id}
          ref={inputRef}
          type={show ? 'text' : 'password'}
          required={required}
          disabled={disabled}
          className="field field-lg"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="field-reveal"
        >
          <svg
            className="h-[18px] w-[18px]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.7}
            aria-hidden="true"
          >
            {(show ? EYE_OFF : EYE).map((d) => (
              <path key={d} strokeLinecap="round" strokeLinejoin="round" d={d} />
            ))}
          </svg>
        </button>
      </div>
      {status}
    </div>
  );
};

/**
 * Two-step signup:
 *   1. phone + email + password  -> POST /signup/start/  (sends the SMS)
 *   2. 6-digit code              -> POST /signup/verify/ (creates the account)
 *
 * The username is never asked for: the backend derives one from the email -
 * and the account is logged in straight from step 2, so there is no bounce
 * through the login screen after verifying.
 */
const SignupPage = () => {
  const navigate = useNavigate();
  const { setTokens, setUser } = useAuthStore();

  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const confirmRef = useRef(null);

  const [code, setCode] = useState(Array(OTP_LENGTH).fill(''));
  const [resendIn, setResendIn] = useState(0);
  const inputsRef = useRef([]);

  // Countdown for the resend button. Ticks once a second while > 0.
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const errMsg = (err, fallback) => {
    if (!err?.response) return err?.request ? 'Unable to reach the server.' : fallback;
    const data = err.response.data;
    if (data?.error) return data.error;
    if (data?.detail) return data.detail;
    if (typeof data === 'object' && data) {
      const msgs = Object.entries(data)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
        .join('; ');
      return msgs || fallback;
    }
    return fallback;
  };

  const startOtp = async (e) => {
    e?.preventDefault();
    setError('');
    if (!/^\d{10}$/.test(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      confirmRef.current?.focus();
      return;
    }

    setLoading(true);
    try {
      await api.post('/signup/start/', { phone, email, password });
      setStep(2);
      setCode(Array(OTP_LENGTH).fill(''));
      setResendIn(RESEND_SECONDS);
      // Focus the first box once the new step has rendered.
      setTimeout(() => inputsRef.current[0]?.focus(), 50);
    } catch (err) {
      setError(errMsg(err, 'Could not send the code.'));
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    if (resendIn > 0) return;
    setError('');
    setLoading(true);
    try {
      await api.post('/signup/resend/', { phone });
      setCode(Array(OTP_LENGTH).fill(''));
      setResendIn(RESEND_SECONDS);
      inputsRef.current[0]?.focus();
    } catch (err) {
      setError(errMsg(err, 'Could not resend the code.'));
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e) => {
    e?.preventDefault();
    const joined = code.join('');
    if (joined.length !== OTP_LENGTH) {
      setError('Enter the full 6-digit code.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await api.post('/signup/verify/', {
        phone,
        email,
        password,
        code: joined,
      });
      // Backend returns tokens on success: sign the user straight in.
      setTokens(res.data.access, res.data.refresh);
      setUser(res.data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(errMsg(err, 'Verification failed.'));
      // A rejected code should not leave stale digits behind for the retry.
      setCode(Array(OTP_LENGTH).fill(''));
      inputsRef.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const onCodeChange = (index, value) => {
    // Only digits; paste of a full code fills every box at once.
    const digits = value.replace(/\D/g, '');
    if (digits.length > 1) {
      const next = Array(OTP_LENGTH).fill('');
      digits.slice(0, OTP_LENGTH).split('').forEach((d, i) => { next[i] = d; });
      setCode(next);
      const focusAt = Math.min(digits.length, OTP_LENGTH - 1);
      inputsRef.current[focusAt]?.focus();
      return;
    }
    const next = [...code];
    next[index] = digits;
    setCode(next);
    if (digits && index < OTP_LENGTH - 1) inputsRef.current[index + 1]?.focus();
  };

  const onCodeKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const onCodePaste = (e) => {
    e.preventDefault();
    const text = (e.clipboardData.getData('text') || '').replace(/\D/g, '');
    if (text) onCodeChange(0, text);
  };

  const maskedPhone = phone ? `${phone.slice(0, 2)}•••••${phone.slice(-3)}` : '';

  return (
    <div>
      <h1 className="text-[1.6rem] font-bold leading-tight tracking-[-0.03em] text-ink">
        {step === 1 ? 'Create your account' : 'Check your phone'}
      </h1>
      <p className="mt-1.5 text-sm text-gray-500">
        {step === 1
          ? 'Two minutes to set up your hostel workspace.'
          : `We texted a 6-digit code to +91 ${maskedPhone}`}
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

      {step === 1 && (
        <form onSubmit={startOtp} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="su-phone"
              className="mb-1.5 block text-[13px] font-semibold text-gray-700"
            >
              Mobile number
            </label>
            <div className="flex">
              <span className="inline-flex items-center rounded-l-lg border border-r-0 border-gray-200 bg-gray-50 px-3 text-sm font-semibold text-gray-500 select-none">
                +91
              </span>
              <input
                id="su-phone"
                type="tel"
                inputMode="numeric"
                required
                className="field field-lg rounded-l-none"
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                autoComplete="tel-national"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="su-email"
              className="mb-1.5 block text-[13px] font-semibold text-gray-700"
            >
              Email
            </label>
            <input
              id="su-email"
              type="email"
              required
              className="field field-lg"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>

          <PasswordInput
            id="su-password"
            label="Password"
            placeholder="At least 8 characters"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            disabled={loading}
            status={
              password && password.length < 8 ? (
                <p className="pw-status pw-status-bad">
                  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01" />
                  </svg>
                  Use at least 8 characters.
                </p>
              ) : null
            }
          />

          <PasswordInput
            id="su-confirm"
            label="Confirm password"
            placeholder="Re-enter your password"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            inputRef={confirmRef}
            disabled={loading}
            status={
              confirm ? (
                confirm === password ? (
                  <p className="pw-status pw-status-ok">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                    Passwords match
                  </p>
                ) : (
                  <p className="pw-status pw-status-bad">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Passwords do not match
                  </p>
                )
              ) : null
            }
          />

          <button type="submit" disabled={loading} className="btn btn-primary btn-block mt-2">
            {loading && <span className="spinner" aria-hidden="true" />}
            {loading ? 'Sending code…' : 'Send OTP'}
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={verifyOtp} className="mt-6 space-y-5">
          {/* flex-1 boxes shrink on a 320px phone instead of overflowing -
              six fixed 44px boxes plus gaps would push past the card edge. */}
          <div>
            <span className="mb-2 block text-[13px] font-semibold text-gray-700">
              Verification code
            </span>
            <div className="flex gap-1.5 sm:gap-2" onPaste={onCodePaste}>
              {code.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => { inputsRef.current[i] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={OTP_LENGTH}
                  value={digit}
                  onChange={(e) => onCodeChange(i, e.target.value)}
                  onKeyDown={(e) => onCodeKeyDown(i, e)}
                  disabled={loading}
                  aria-label={`Digit ${i + 1}`}
                  className="field field-lg tnum min-w-0 flex-1 h-12 text-center text-lg font-bold"
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || code.join('').length !== OTP_LENGTH}
            className="btn btn-primary btn-block"
          >
            {loading && <span className="spinner" aria-hidden="true" />}
            {loading ? 'Verifying…' : 'Verify & create account'}
          </button>

          <div className="flex items-center justify-between gap-3 text-sm">
            <button
              type="button"
              onClick={() => { setStep(1); setError(''); setConfirm(''); setCode(Array(OTP_LENGTH).fill('')); }}
              className="link-brand"
            >
              Change details
            </button>
            <button
              type="button"
              onClick={resendOtp}
              disabled={resendIn > 0 || loading}
              className="link-brand disabled:text-gray-400 disabled:cursor-not-allowed disabled:no-underline"
            >
              {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-gray-500">
        Already have an account?{' '}
        <button type="button" onClick={() => navigate('/login')} className="link-brand">
          Sign in
        </button>
      </p>
    </div>
  );
};

export default SignupPage;
