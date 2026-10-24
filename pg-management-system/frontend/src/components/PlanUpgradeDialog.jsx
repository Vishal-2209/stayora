import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import usePlanGateStore from '../store/usePlanGateStore';
import usePlan from '../hooks/usePlan';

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

const PLAN_LABEL = { BASIC: 'Free', STANDARD: 'Standard', PREMIUM: 'Premium' };

/**
 * The upgrade prompt, as a dialog rather than a page.
 *
 * The point of this component is what it refuses to do. It does not navigate
 * the user away from where they were, it does not replace the screen with a
 * padlock, and it does not blame them for a configuration. It says which
 * tier the thing they just touched belongs to, shows what that tier adds,
 * and leaves one obvious way forward.
 *
 * Dismissal is cheap on purpose: close button, Escape and backdrop all do
 * the same thing, and none of them are styled as a rejection. A paywall that
 * is expensive to leave teaches people to avoid the product rather than to
 * buy it.
 */
const PlanUpgradeDialog = () => {
  const navigate = useNavigate();
  const { isOpen, minPlan, feature, close } = usePlanGateStore();
  const { plan } = usePlan();
  const panelRef = useRef(null);

  const tier = TIERS[minPlan] ?? TIERS.STANDARD;
  const currentLabel = PLAN_LABEL[plan] ?? 'Free';

  // Move focus into the dialog so keyboard and screen-reader users land on
  // it rather than on whatever is underneath the backdrop.
  useEffect(() => {
    if (isOpen) panelRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [isOpen, close]);

  if (!isOpen) return null;

  const heading = feature
    ? `${feature} is part of the ${tier.name} plan`
    : `This is part of the ${tier.name} plan`;

  const goUpgrade = () => {
    close();
    navigate('/billing');
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-6 animate-fade-in">
      <div
        className="fixed inset-0 bg-gray-900/40 backdrop-blur-[2px]"
        onClick={close}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-gate-title"
        className="relative w-full max-w-[27rem] overflow-hidden rounded-t-lg border border-gray-200 bg-white shadow-[0_24px_60px_-16px_rgba(16,24,40,0.28)] outline-none animate-fade-up sm:rounded-lg"
      >
        <div className="px-6 pt-6 pb-5">
          <div className="flex items-start justify-between gap-4">
            <span className="inline-flex shrink-0 items-center rounded-md bg-amber-500 px-2 py-1 text-[11px] font-semibold leading-none text-gray-900">
              {tier.name} plan
            </span>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="-mr-1.5 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
            >
              <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <h2
            id="plan-gate-title"
            className="mt-4 text-[1.15rem] font-semibold leading-snug tracking-[-0.02em] text-gray-900"
          >
            {heading}
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-gray-600">
            You are on the {currentLabel} plan, so this one is held back for now.{' '}
            {tier.blurb}
          </p>
        </div>

        <div className="border-t border-gray-200 px-6 py-5">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-gray-500">
            What {tier.name} adds
          </p>
          <ul className="mt-3 space-y-2">
            {tier.bullets.map((b) => (
              <li key={b} className="flex items-start gap-2.5 text-[13.5px] text-gray-700">
                <svg
                  className="mt-[3px] h-3.5 w-3.5 shrink-0 text-brand"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
                {b}
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-gray-200 px-6 py-4">
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button type="button" onClick={goUpgrade} className="btn btn-primary btn-stack">
              Upgrade to {tier.name}
            </button>
            <button type="button" onClick={close} className="btn btn-quiet btn-stack">
              Not now
            </button>
          </div>
          <p className="mt-3 text-center text-[11.5px] text-gray-500">
            Billed monthly in INR. Change or cancel anytime from Billing.
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default PlanUpgradeDialog;
