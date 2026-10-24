import { useNavigate } from 'react-router-dom';

const TIERS = {
  STANDARD: {
    name: 'Standard',
    blurb: 'Weekly menus, grocery inventory, consumption rules and low-stock alerts.',
    bullets: [
      'Weekly menu planning grid',
      'Grocery inventory and stock levels',
      'Ingredient consumption rules',
      'Automatic low-stock alerts',
    ],
  },
  PREMIUM: {
    name: 'Premium',
    blurb: 'Face recognition check-in, analytics, reports and headcount prediction.',
    bullets: [
      'Face recognition attendance',
      'Six analytics views with filters',
      'CSV, Excel and PDF export',
      'Meal headcount forecasting',
    ],
  },
};

/**
 * The locked state of a paid feature.
 *
 * Shown full-page where the whole route is gated, so it has to do more than
 * say "no": it lists what the tier actually adds and gives one way out to
 * Billing. Kept flat (border + type + one button) rather than a decorative
 * illustration, which would make the paywall look like marketing.
 */
const PlanGate = ({ minPlan = 'STANDARD', title, children }) => {
  const navigate = useNavigate();
  const tier = TIERS[minPlan] ?? TIERS.STANDARD;

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-4">
        <div>
          <h2 className="text-[15px] font-semibold text-gray-900">{title}</h2>
          <p className="mt-0.5 text-[13px] text-gray-500">
            Included with the {tier.name} plan
          </p>
        </div>
        <span className="shrink-0 rounded-md border border-amber-500 bg-amber-500 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-gray-900">
          {tier.name}
        </span>
      </header>

      <div className="px-6 py-8 sm:px-8 sm:py-10">
        <div className="max-w-lg">
          <p className="text-sm leading-relaxed text-gray-600">
            {children ?? tier.blurb}
          </p>

          <ul className="mt-5 space-y-2.5">
            {tier.bullets.map((b) => (
              <li key={b} className="flex items-start gap-2.5 text-[13.5px] text-gray-600">
                <svg
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
                {b}
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              onClick={() => navigate('/billing')}
              className="btn btn-primary"
            >
              Upgrade to {tier.name}
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-md px-3 py-2.5 text-sm font-medium text-gray-500 transition-colors hover:text-gray-800"
            >
              Back to dashboard
            </button>
          </div>

          <p className="mt-4 text-xs text-gray-500">
            Billed monthly in INR. Upgrade, downgrade or cancel anytime from Billing.
          </p>
        </div>
      </div>
    </div>
  );
};

export default PlanGate;
