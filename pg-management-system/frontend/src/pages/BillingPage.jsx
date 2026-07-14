import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import ConfirmModal from '../components/ConfirmModal';
import api from '../services/api';
const PLANS = [
  {
    name: 'BASIC', label: 'Basic', price: '0',
    description: 'Essential tools for small PG operations',
    features: ['Room & Resident Management', 'PG Profile Configuration', 'Meal Schedules Tracking', 'Daily Attendance Logs', 'Standard Multi-tenancy'],
    btnClass: 'bg-gray-900 hover:bg-gray-800 text-white',
  },
  {
    name: 'STANDARD', label: 'Standard', price: '3,999',
    description: 'Advanced scheduling and kitchen integrations',
    features: ['Everything in Basic', 'Weekly Menu Management Grid', 'Grocery Inventory Tracking', 'Ingredient Consumption Rules', 'Inventory Calculations & Alerts'],
    btnClass: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    popular: true,
  },
  {
    name: 'PREMIUM', label: 'Premium', price: '7,999',
    description: 'AI recognition and full analytics suite',
    features: ['Everything in Standard', 'Biometric Face Recognition', 'Real-time Automated Scanning', 'Deep Analytics & Trends', 'Headcount Prediction Engine'],
    btnClass: 'bg-gray-900 hover:bg-gray-800 text-white',
  },
];

const BillingPage = () => {
  const queryClient = useQueryClient();
  const [selectedPg, setSelectedPg] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });

  const { data: pgs } = useQuery({ queryKey: ['pgs'], queryFn: () => api.get('/pgs/').then(res => res.data) });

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

  const purchaseMutation = useMutation({ mutationFn: (plan) => api.post('/billing/subscription/purchase/', { pg_id: selectedPg, plan }), onSuccess: () => { invalidateAll(); setActionSuccess('Subscription purchased!'); }, onError: (e) => setActionError(e.response?.data?.error || 'Failed.') });
  const upgradeMutation = useMutation({ mutationFn: (plan) => api.post('/billing/subscription/upgrade/', { pg_id: selectedPg, plan }), onSuccess: () => { invalidateAll(); setActionSuccess('Plan upgraded!'); }, onError: (e) => setActionError(e.response?.data?.error || 'Failed.') });
  const downgradeMutation = useMutation({ mutationFn: (plan) => api.post('/billing/subscription/downgrade/', { pg_id: selectedPg, plan }), onSuccess: () => { invalidateAll(); setActionSuccess('Plan downgraded.'); }, onError: (e) => setActionError(e.response?.data?.error || 'Failed.') });
  const renewMutation = useMutation({ mutationFn: () => api.post('/billing/subscription/renew/', { pg_id: selectedPg }), onSuccess: () => { invalidateAll(); setActionSuccess('Subscription renewed!'); }, onError: (e) => setActionError(e.response?.data?.error || 'Failed.') });
  const cancelMutation = useMutation({ mutationFn: () => api.post('/billing/subscription/cancel/', { pg_id: selectedPg }), onSuccess: () => { invalidateAll(); setActionSuccess('Subscription cancelled.'); }, onError: (e) => setActionError(e.response?.data?.error || 'Failed.') });

  const handlePlanAction = (target) => {
    setActionError(''); setActionSuccess('');
    if (!activeSub) { purchaseMutation.mutate(target); return; }
    const current = planRank[activeSub.plan] || 0, targetRank = planRank[target] || 0;
    if (targetRank > current) upgradeMutation.mutate(target);
    else if (targetRank < current) setConfirmModal({ isOpen: true, title: 'Downgrade Plan', message: `Downgrade to ${target}? Some features may be restricted.`, action: () => downgradeMutation.mutate(target) });
  };

  return (
    <div className="space-y-6 max-w-5xl pb-8">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Billing & Subscriptions</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage plans and view transaction history.</p>
      </div>

      <div className="card p-4 max-w-xs">
        <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1.5">Property</label>
        <select value={selectedPg} onChange={e => { setSelectedPg(e.target.value); setActionError(''); setActionSuccess(''); }} className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-gray-900 focus:border-gray-900">
          <option value="" disabled>Select PG</option>
          {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
        </select>
      </div>

      {actionError && <div className="px-3 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">{actionError}</div>}
      {actionSuccess && <div className="px-3 py-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{actionSuccess}</div>}

      {selectedPg && (
        <div className="space-y-6">
          {/* Active sub */}
          <div className="card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Current Plan</p>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-gray-900">{activeSub?.is_active ? `${activeSub.plan} Tier` : 'No Active Subscription'}</span>
                {activeSub?.is_active && <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-700 rounded">Active</span>}
                {activeSub && !activeSub.is_active && <span className="px-2 py-0.5 text-xs font-semibold bg-red-100 text-red-700 rounded">{activeSub.status}</span>}
              </div>
              {activeSub && <p className="text-xs text-gray-500 mt-1">Expires {new Date(activeSub.end_date).toLocaleDateString()} &middot; Started {new Date(activeSub.start_date).toLocaleDateString()}</p>}
            </div>
            {activeSub?.is_active && (
              <div className="flex gap-2">
                <button onClick={() => { setActionError(''); setActionSuccess(''); renewMutation.mutate(); }} disabled={renewMutation.isPending} className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition disabled:opacity-50">Renew +30d</button>
                {activeSub.status !== 'CANCELLED' && (
                  <button onClick={() => { setActionError(''); setActionSuccess(''); setConfirmModal({ isOpen: true, title: 'Cancel Subscription', message: 'Lose premium benefits after end date?', action: () => cancelMutation.mutate() }); }} disabled={cancelMutation.isPending} className="px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition disabled:opacity-50">Cancel</button>
                )}
              </div>
            )}
          </div>

          {/* Plans */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PLANS.map((plan) => {
              const isActive = currentPlan === plan.name;
              const isUpgrade = activeSub && planRank[plan.name] > planRank[activeSub.plan];
              const isDowngrade = activeSub && planRank[plan.name] < planRank[activeSub.plan];
              let btnText = 'Get Started';
              if (isActive) btnText = 'Current Plan';
              else if (isUpgrade) btnText = 'Upgrade';
              else if (isDowngrade) btnText = 'Downgrade';

              return (
                <div key={plan.name} className={`card p-5 flex flex-col ${plan.popular ? 'ring-2 ring-indigo-600' : ''} ${isActive ? 'ring-2 ring-emerald-600' : ''}`}>
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-gray-900">{plan.label}</span>
                      {plan.popular && !isActive && <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">POPULAR</span>}
                      {isActive && <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">CURRENT</span>}
                    </div>
                    <div className="flex items-baseline gap-0.5">
                      <span className="text-2xl font-bold text-gray-900">₹{plan.price}</span>
                      <span className="text-sm text-gray-500">/mo</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1.5">{plan.description}</p>
                  </div>
                  <ul className="space-y-2 mb-5 flex-1">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                        <svg className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                        {f}
                      </li>
                    ))}
                  </ul>
                  <button onClick={() => handlePlanAction(plan.name)} disabled={isActive || purchaseMutation.isPending || upgradeMutation.isPending || downgradeMutation.isPending} className={`w-full py-2 text-sm font-medium rounded-md transition disabled:opacity-40 ${isActive ? 'bg-gray-100 text-gray-400 cursor-default' : plan.btnClass}`}>
                    {btnText}
                  </button>
                </div>
              );
            })}
          </div>

          {/* History */}
          <div className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-900">Billing History</h2>
            </div>
            {pgHistory.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-400">No transactions yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead><tr className="border-b border-gray-100">
                    <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Date</th>
                    <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Action</th>
                    <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Plan</th>
                    <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Amount</th>
                    <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Notes</th>
                  </tr></thead>
                  <tbody className="divide-y divide-gray-50">
                    {pgHistory.map(h => (
                      <tr key={h.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3 text-gray-500 whitespace-nowrap">{new Date(h.timestamp).toLocaleDateString()}</td>
                        <td className="px-5 py-3"><span className={`px-2 py-0.5 text-xs font-semibold rounded ${h.action === 'PURCHASE' ? 'bg-emerald-100 text-emerald-700' : h.action === 'UPGRADE' ? 'bg-indigo-100 text-indigo-700' : h.action === 'RENEW' ? 'bg-sky-100 text-sky-700' : h.action === 'CANCEL' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>{h.action}</span></td>
                        <td className="px-5 py-3 font-medium text-gray-900">{h.plan}</td>
                        <td className="px-5 py-3 font-medium text-gray-900">₹{parseFloat(h.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                        <td className="px-5 py-3 text-gray-500 max-w-[180px] truncate">{h.notes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal isOpen={confirmModal.isOpen} title={confirmModal.title} message={confirmModal.message} onConfirm={() => { confirmModal.action?.(); setConfirmModal({ ...confirmModal, isOpen: false }); }} onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })} />
    </div>
  );
};

export default BillingPage;
