import { Outlet } from 'react-router-dom';

/**
 * The auth surface: logo, then the form, centred on a soft two-glow
 * background. There is no marketing panel here: the landing page already
 * does that job, and a split screen just pushes the form below the fold on
 * a laptop.
 *
 * The card is `max-w-[25rem]` so the eye never has to travel, and the
 * wrapper is `100dvh` (not `100vh`) so mobile browser chrome doesn't clip
 * the footer off the bottom.
 */
const AuthLayout = () => (
  <div className="auth-bg min-h-[100dvh] flex flex-col items-center justify-center px-5 py-10">
    <div className="w-full max-w-[25rem]">
      {/* The wordmark on its own. An icon plus a "Stayora" text label beside
          it is the logo doing double duty with the type; the lockup already
          contains the name, so it stands alone here. */}
      <div className="mb-7 flex justify-center">
        <img
          src="/logo-wordmark.png"
          alt="Stayora"
          width="1000"
          height="194"
          className="h-7 w-auto"
        />
      </div>

      <div className="rounded-lg border border-gray-200/70 bg-white p-7 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_28px_-12px_rgba(16,24,40,0.10)] sm:p-8">
        <Outlet />
      </div>

      <p className="mt-6 text-center text-xs text-gray-500">
        Hostel &amp; student housing, run from one place.
      </p>
    </div>
  </div>
);

export default AuthLayout;
