import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import ConfirmModal from '../components/ConfirmModal';
import api from '../services/api';
import useAuthStore from '../store/useAuthStore';
import { openRazorpayCheckout } from '../services/razorpay';

// Server-side source of truth lives in billing/views.py. These mirror it purely
// for labelling: the backend recomputes the real charge when creating an order.
const PLAN_PRICE = { BASIC: 0, STANDARD: 3999, PREMIUM: 7999 };

const PLANS = [
  {
    name: 'BASIC', label: 'Basic', price: '0',
    description: 'Essential tools for small properties',
    features: ['Room & Resident Management', 'Property Profile Configuration', 'Meal Schedules Tracking', 'Daily Attendance Logs', 'Standard Multi-tenancy'],
    btnClass: 'bg-gray-900 hover:bg-gray-800 text-white',
  },
  {
    name: 'STANDARD', label: 'Standard', price: '3,999',
    description: 'Advanced scheduling and kitchen integrations',
    features: ['Everything in Basic', 'Weekly Menu Management Grid', 'Grocery Inventory Tracking', 'Ingredient Consumption Rules', 'Inventory Calculations & Alerts'],
    btnClass: 'bg-brand-600 hover:bg-brand-700 text-white',
    popular: true,
  },
  {
    name: 'PREMIUM', label: 'Premium', price: '7,999',
    description: 'AI recognition and full analytics suite',
    features: ['Everything in Standard', 'Biometric Face Recognition', 'Real-time Automated Scanning', 'Deep Analytics & Trends', 'Headcount Prediction Engine'],
    btnClass: 'bg-gray-900 hover:bg-gray-800 text-white',
  },
];

/** Which tinted chip a history row gets; the table and the phone list share it. */
const badgeClass = (action) =>
  ({
    PURCHASE: 'bg-emerald-100 text-emerald-700',
    UPGRADE: 'bg-brand-100 text-brand-700',
    RENEW: 'bg-sky-100 text-sky-700',
    CANCEL: 'bg-red-100 text-red-700',
  })[action] ?? 'bg-gray-100 text-gray-700';

const BillingPage = () => {
  const queryClient = useQueryClient();
  const [selectedPg, setSelectedPg] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });

  const { data: pgs } = useQuery({ queryKey: ['pgs'], queryFn: () => api.get('/pgs/').then(res => res.data) });
  const user = useAuthStore(s => s.user);

  const [payingPlan, setPayingPlan] = useState(null);

  useEffect(() => {
    if (pgs?.length > 0 && !selectedPg) {
      setTimeout(() => setSelectedPg(pgs[0].id.toString()), 0);
    }
  }, [pgs, selectedPg]);

  const { data: subscriptions } = useQuery({ queryKey: ['subscriptions'], queryFn: () => api.get('/billing/subscription/').then(res => res.data) });
  const { data: historyData } = useQuery({ queryKey: ['billing-history'], queryFn: () => api.get('/billing/subscription/history/').then(res => res.data) });

  const activeSub = subscriptions?.find(s => s.pg?.toString() === selectedPg?.toString());
  const pgHistory = historyData?.filter(h => h.pg?.toString() === selectedPg?.toString()) || [];
  const planRank = { BASIC: 1, STANDARD: 2, PREMIUM: 3 };
  const currentPlan = activeSub?.is_active ? activeSub.plan : null;

  const invalidateAll = () => { queryClient.invalidateQueries(['subscriptions']); queryClient.invalidateQueries(['billing-history']); };

  // Paid upgrades go through runCheckout (create-order → Razorpay): the
  // backend refuses POST /subscription/upgrade/ with 402.
  // A property with no subscription row yet has nothing to upgrade: the backend
  // rejects `upgrade` with a 404 in that case, so the free Basic plan has to go
  // through `purchase`, which is the endpoint that creates the first row.
  const purchaseMutation = useMutation({ mutationFn: (plan) => api.post('/billing/subscription/purchase/', { pg_id: selectedPg, plan }), onSuccess: () => { invalidateAll(); setActionSuccess('Plan activated!'); }, onError: (e) => setActionError(e.response?.data?.error || 'Failed.') });
  const downgradeMutation = useMutation({ mutationFn: (plan) => api.post('/billing/subscription/downgrade/', { pg_id: selectedPg, plan }), onSuccess: () => { invalidateAll(); setActionSuccess('Plan downgraded.'); }, onError: (e) => setActionError(e.response?.data?.error || 'Failed.') });
  // BASIC-only: the backend refuses this endpoint with 402 for paid tiers,
  // which renew through runCheckout instead (see handleRenew).
  const renewMutation = useMutation({ mutationFn: () => api.post('/billing/subscription/renew/', { pg_id: selectedPg }), onSuccess: () => { invalidateAll(); setActionSuccess('Subscription renewed!'); }, onError: (e) => setActionError(e.response?.data?.error || 'Failed.') });
  const cancelMutation = useMutation({ mutationFn: () => api.post('/billing/subscription/cancel/', { pg_id: selectedPg }), onSuccess: () => { invalidateAll(); setActionSuccess('Subscription cancelled.'); }, onError: (e) => setActionError(e.response?.data?.error || 'Failed.') });

  // Mirror the backend's `_amount_due_paise`: it looks at the stored plan on
  // the subscription row regardless of status, so an expired/cancelled
  // STANDARD still credits ₹3,999 toward an upgrade. Using is_active here made
  // the UI quote a higher price than the server actually charged.
  const currentPrice = activeSub ? (PLAN_PRICE[activeSub.plan] ?? 0) : 0;

  /**
   * What the backend will actually collect for this change. A new plan costs
   * the full price; an upgrade costs only the difference; a downgrade (or the
   * free tier) costs nothing and never reaches Razorpay. A renewal (same tier
   * as the stored subscription) costs the full price — the server quotes the
   * same figure in _amount_due_paise, so the two always agree.
   */
  const amountDue = (planName) => {
    if (activeSub && activeSub.plan === planName) return PLAN_PRICE[planName] ?? 0;
    return Math.max((PLAN_PRICE[planName] ?? 0) - currentPrice, 0);
  };

  /**
   * Runs the paid flow: ask the backend for an order, open Razorpay, then let
   * the backend verify the signature. Only a verified signature activates the
   * plan: a dismissed or failed payment changes nothing.
   */
  const runCheckout = async (planName) => {
    setActionError('');
    setActionSuccess('');
    setPayingPlan(planName);
    try {
      const { data: order } = await api.post('/billing/create-order/', {
        pg_id: selectedPg,
        plan: planName,
      });

      const result = await openRazorpayCheckout({
        order,
        description: `Stayora ${planName} plan`,
        user: {
          name: [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username,
          email: user?.email,
        },
        onVerify: (payment) => api.post('/billing/verify-payment/', {
          razorpay_order_id: payment.razorpay_order_id,
          razorpay_payment_id: payment.razorpay_payment_id,
          razorpay_signature: payment.razorpay_signature,
        }),
      });

      if (result.status === 'success') {
        invalidateAll();
        setActionSuccess('Payment verified: plan activated!');
      } else if (result.status === 'cancelled') {
        setActionError('Payment cancelled. No money was charged.');
      } else {
        setActionError(result.message || 'Payment could not be completed.');
      }
    } catch (err) {
      setActionError(err.response?.data?.error || 'Could not start checkout.');
    } finally {
      setPayingPlan(null);
    }
  };

  /**
   * Renewing: BASIC is free so it takes the no-gateway endpoint; every paid
   * tier opens Razorpay — create-order prices a same-plan renewal at the full
   * plan amount, and verification adds 30 days on top of the current end date.
   */
  const handleRenew = () => {
    setActionError('');
    setActionSuccess('');
    if (payingPlan) return;
    if ((PLAN_PRICE[activeSub.plan] ?? 0) === 0) renewMutation.mutate();
    else runCheckout(activeSub.plan);
  };

  const handlePlanAction = (target) => {
    setActionError('');
    setActionSuccess('');

    const targetRank = planRank[target] || 0;

    // Free paths: the very first (Basic) plan, and any downgrade.
    const isPaid = amountDue(target) > 0;

    if (!activeSub) {
      if (isPaid) runCheckout(target);
      else setConfirmModal({
        isOpen: true,
        title: 'Activate Free Plan',
        message: 'Activate the Basic plan at no cost?',
        action: () => purchaseMutation.mutate(target),
      });
      return;
    }

    const current = planRank[activeSub.plan] || 0;
    if (targetRank > current) {
      runCheckout(target);
    } else if (targetRank < current) {
      setConfirmModal({
        isOpen: true,
        title: 'Downgrade Plan',
        message: `Downgrade to ${target}? Some features may be restricted.`,
        action: () => downgradeMutation.mutate(target),
      });
    } else if (!activeSub.is_active) {
      // Same tier on an expired/cancelled subscription: the card doubles as
      // the renew button, since the "Renew +30d" control only renders while
      // the subscription is active.
      handleRenew();
    }
  };

  return (
    <div className="space-y-5 max-w-5xl pb-8">
      <div>
        <h1 className="text-lg font-semibold tracking-[-0.02em] text-gray-900 sm:text-xl">Billing &amp; Subscriptions</h1>
        <p className="mt-1 text-[13.5px] text-gray-500">Manage plans and view transaction history.</p>
      </div>

      {/* Full width below sm: this card holds one select, and a 320px box
          for a single dropdown spent a third of a phone screen on it. */}
      <div className="card p-4 sm:max-w-xs">
        <label htmlFor="billing-pg" className="mb-1.5 block text-xs font-medium text-gray-500">Property</label>
        <select id="billing-pg" value={selectedPg} onChange={e => { setSelectedPg(e.target.value); setActionError(''); setActionSuccess(''); }} className="field cursor-pointer">
          <option value="" disabled>Select Property</option>
          {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
        </select>
      </div>

      {/* Messages, not buttons: `.btn` is nowrap inline-flex, which ran a
          long error straight off a phone screen instead of wrapping it. */}
      {actionError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{actionError}</div>
      )}
      {actionSuccess && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">{actionSuccess}</div>
      )}

      {selectedPg && (
        <div className="space-y-6">
          {/* Active sub */}
          <div className="card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">Current Plan</p>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-gray-900">{activeSub?.is_active ? `${activeSub.plan} Tier` : 'No Active Subscription'}</span>
                {activeSub?.is_active && <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-700 rounded">Active</span>}
                {activeSub && !activeSub.is_active && <span className="px-2 py-0.5 text-xs font-semibold bg-red-100 text-red-700 rounded">{activeSub.status}</span>}
              </div>
              {activeSub && <p className="text-xs text-gray-500 mt-1">Expires {new Date(activeSub.end_date).toLocaleDateString()} &middot; Started {new Date(activeSub.start_date).toLocaleDateString()}</p>}
            </div>
            {activeSub?.is_active && (
              <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:flex sm:w-auto">
                <button onClick={handleRenew} disabled={payingPlan !== null || renewMutation.isPending} className="btn btn-secondary">{payingPlan === activeSub.plan ? 'Opening payment…' : 'Renew +30d'}</button>
                {activeSub.status !== 'CANCELLED' && (
                  <button onClick={() => { setActionError(''); setActionSuccess(''); setConfirmModal({ isOpen: true, title: 'Cancel Subscription', message: 'Lose premium benefits after end date?', action: () => cancelMutation.mutate() }); }} disabled={cancelMutation.isPending} className="btn btn-danger">Cancel</button>
                )}
              </div>
            )}
          </div>

          {/* Plans */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
            {PLANS.map((plan) => {
              const isActive = currentPlan === plan.name;
              const isUpgrade = activeSub?.is_active && planRank[plan.name] > planRank[activeSub.plan];
              const isDowngrade = activeSub?.is_active && planRank[plan.name] < planRank[activeSub.plan];
              const isRenewal = !!activeSub && activeSub.plan === plan.name && !activeSub.is_active;
              const due = amountDue(plan.name);
              const isPaying = payingPlan === plan.name;

              let btnText = due > 0 ? `Pay ₹${due.toLocaleString('en-IN')}` : 'Get Started';
              if (isActive) btnText = 'Current Plan';
              else if (isRenewal) btnText = due > 0 ? `Renew · ₹${due.toLocaleString('en-IN')}` : 'Renew Free';
              else if (isUpgrade) btnText = due > 0 ? `Upgrade · ₹${due.toLocaleString('en-IN')}` : 'Upgrade';
              else if (isDowngrade) btnText = 'Downgrade';

              return (
                <div key={plan.name} className={`card flex flex-col p-4 sm:p-5 ${plan.popular ? 'ring-2 ring-brand-600' : ''} ${isActive ? 'ring-2 ring-emerald-600' : ''}`}>
                  <div className="mb-3 sm:mb-4">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-gray-900">{plan.label}</span>
                      {plan.popular && !isActive && <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-600">POPULAR</span>}
                      {isActive && <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600">CURRENT</span>}
                    </div>
                    <div className="flex items-baseline gap-0.5">
                      <span className="text-2xl font-bold text-gray-900">₹{plan.price}</span>
                      <span className="text-sm text-gray-500">/mo</span>
                    </div>
                    <p className="mt-1.5 text-xs text-gray-500">{plan.description}</p>
                    {!isActive && due > 0 && currentPrice > 0 && !isRenewal && (
                      <p className="mt-1 text-[11px] text-gray-500">Charged today, the difference from your current plan</p>
                    )}
                    {isRenewal && due > 0 && (
                      <p className="mt-1 text-[11px] text-gray-500">Another 30 days of {plan.label}, charged today</p>
                    )}
                  </div>
                  <ul className="mb-4 flex-1 space-y-2 sm:mb-5">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-2 text-[13.5px] text-gray-600 sm:text-sm">
                        <svg className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                        {f}
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => handlePlanAction(plan.name)}
                    disabled={isActive || isPaying || payingPlan !== null || downgradeMutation.isPending || purchaseMutation.isPending}
                    className={`w-full py-2 text-sm font-medium rounded-md transition disabled:opacity-40 ${isActive ? 'bg-gray-100 text-gray-500 cursor-default' : plan.btnClass}`}
                  >
                    {isPaying ? 'Opening payment…' : btnText}
                  </button>
                </div>
              );
            })}
          </div>

          {/* History */}
          <div className="card overflow-hidden">
            <div className="border-b border-gray-100 px-4 py-3.5 sm:px-5">
              <h2 className="text-sm font-semibold text-gray-900">Billing History</h2>
            </div>
            {pgHistory.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">No transactions yet.</div>
            ) : (
              <>
                {/* Five columns and a 180px notes cell cannot share a phone
                    width, so the same rows are restated as a list: date,
                    plan and amount stay visible without dragging the table
                    sideways to read them. */}
                <ul className="divide-y divide-gray-100 sm:hidden">
                  {pgHistory.map(h => (
                    <li key={h.id} className="px-4 py-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className={`rounded px-2 py-0.5 text-xs font-semibold ${badgeClass(h.action)}`}>{h.action}</span>
                        <span className="tnum text-[15px] font-semibold text-gray-900">
                          ₹{parseFloat(h.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-gray-500">
                        <span>{h.plan} plan</span>
                        <span className="tnum">{new Date(h.timestamp).toLocaleDateString()}</span>
                      </div>
                      {h.notes && <p className="mt-1 text-xs leading-relaxed text-gray-500">{h.notes}</p>}
                    </li>
                  ))}
                </ul>

                <div className="hidden overflow-x-auto sm:block">
                  <table className="min-w-full text-sm">
                    <thead><tr className="border-b border-gray-100">
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">Date</th>
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">Action</th>
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">Plan</th>
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">Amount</th>
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">Notes</th>
                    </tr></thead>
                    <tbody className="divide-y divide-gray-50">
                      {pgHistory.map(h => (
                        <tr key={h.id} className="hover:bg-gray-50">
                          <td className="px-5 py-3 text-gray-500 whitespace-nowrap">{new Date(h.timestamp).toLocaleDateString()}</td>
                          <td className="px-5 py-3"><span className={`px-2 py-0.5 text-xs font-semibold rounded ${badgeClass(h.action)}`}>{h.action}</span></td>
                          <td className="px-5 py-3 font-medium text-gray-900">{h.plan}</td>
                          <td className="px-5 py-3 font-medium text-gray-900">₹{parseFloat(h.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td className="px-5 py-3 text-gray-500 max-w-[180px] truncate">{h.notes || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmModal isOpen={confirmModal.isOpen} title={confirmModal.title} message={confirmModal.message} onConfirm={() => { confirmModal.action?.(); setConfirmModal({ ...confirmModal, isOpen: false }); }} onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })} />
    </div>
  );
};

export default BillingPage;
