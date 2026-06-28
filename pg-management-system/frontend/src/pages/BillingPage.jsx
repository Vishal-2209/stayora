import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import ConfirmModal from '../components/ConfirmModal';
import api from '../services/api';
import useAuthStore from '../store/useAuthStore';

const PLANS = [
  {
    name: 'BASIC',
    label: 'Basic Tier',
    price: '₹0.00',
    description: 'Essential management tools for small operations.',
    features: [
      'Room & Resident Management',
      'PG Profile Configuration',
      'Meal Schedules Tracking',
      'Daily Attendance Logs',
      'Standard Multi-tenancy Isolation'
    ],
    bgClass: 'bg-white border-gray-200',
    btnClass: 'bg-gray-800 text-white hover:bg-gray-900',
    badgeClass: 'bg-gray-100 text-gray-800 border-gray-200'
  },
  {
    name: 'STANDARD',
    label: 'Standard Tier',
    price: '₹3,999.00',
    description: 'Advanced scheduling and full kitchen/grocery integrations.',
    features: [
      'Everything in Basic Tier',
      'Weekly Menu Management Grid',
      'Grocery Inventory Tracking (CRUD)',
      'Ingredient Consumption Rules',
      'Inventory calculations & shortages'
    ],
    bgClass: 'bg-indigo-50/50 border-indigo-200 ring-2 ring-indigo-500/20',
    btnClass: 'bg-indigo-600 text-white hover:bg-indigo-700',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200'
  },
  {
    name: 'PREMIUM',
    label: 'Premium Tier',
    price: '₹7,999.00',
    description: 'AI face recognition attendance & full analytics reporting.',
    features: [
      'Everything in Standard Tier',
      'Biometric Face Recognition integration',
      'Real-time automated scan attendance',
      'Deep Analytics reports & trends',
      'Headcount prediction engine'
    ],
    bgClass: 'bg-gradient-to-br from-violet-50 to-indigo-50 border-violet-300 ring-2 ring-violet-500/40',
    btnClass: 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-700 hover:to-indigo-700',
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200'
  }
];

const BillingPage = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const isOwner = user?.role === 'OWNER';
  const [selectedPg, setSelectedPg] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  useEffect(() => {
    if (pgs && pgs.length > 0 && !selectedPg) {
      setTimeout(() => setSelectedPg(pgs[0].id.toString()), 0);
    }
  }, [pgs, selectedPg]);

  const { data: subscriptions } = useQuery({
    queryKey: ['subscriptions'],
    queryFn: () => api.get('/billing/subscription/').then(res => res.data)
  });

  const { data: historyData } = useQuery({
    queryKey: ['billing-history'],
    queryFn: () => api.get('/billing/subscription/history/').then(res => res.data)
  });

  const activeSub = subscriptions?.find(
    (sub) => sub.pg.toString() === selectedPg.toString()
  );

  const pgHistory = historyData?.filter(
    (h) => h.pg.toString() === selectedPg.toString()
  ) || [];

  const purchaseMutation = useMutation({
    mutationFn: (plan) => api.post('/billing/subscription/purchase/', { pg_id: selectedPg, plan }),
    onSuccess: () => {
      queryClient.invalidateQueries(['subscriptions']);
      queryClient.invalidateQueries(['billing-history']);
      setActionSuccess('Successfully purchased the subscription!');
    },
    onError: (err) => {
      setActionError(err.response?.data?.error || 'Failed to purchase plan.');
    }
  });

  const upgradeMutation = useMutation({
    mutationFn: (plan) => api.post('/billing/subscription/upgrade/', { pg_id: selectedPg, plan }),
    onSuccess: () => {
      queryClient.invalidateQueries(['subscriptions']);
      queryClient.invalidateQueries(['billing-history']);
      setActionSuccess('Successfully upgraded the plan!');
    },
    onError: (err) => {
      setActionError(err.response?.data?.error || 'Failed to upgrade plan.');
    }
  });

  const downgradeMutation = useMutation({
    mutationFn: (plan) => api.post('/billing/subscription/downgrade/', { pg_id: selectedPg, plan }),
    onSuccess: () => {
      queryClient.invalidateQueries(['subscriptions']);
      queryClient.invalidateQueries(['billing-history']);
      setActionSuccess('Successfully downgraded the plan.');
    },
    onError: (err) => {
      setActionError(err.response?.data?.error || 'Failed to downgrade plan.');
    }
  });

  const renewMutation = useMutation({
    mutationFn: () => api.post('/billing/subscription/renew/', { pg_id: selectedPg }),
    onSuccess: () => {
      queryClient.invalidateQueries(['subscriptions']);
      queryClient.invalidateQueries(['billing-history']);
      setActionSuccess('Successfully renewed the subscription!');
    },
    onError: (err) => {
      setActionError(err.response?.data?.error || 'Failed to renew subscription.');
    }
  });

  const cancelMutation = useMutation({
    mutationFn: () => api.post('/billing/subscription/cancel/', { pg_id: selectedPg }),
    onSuccess: () => {
      queryClient.invalidateQueries(['subscriptions']);
      queryClient.invalidateQueries(['billing-history']);
      setActionSuccess('Successfully cancelled the subscription.');
    },
    onError: (err) => {
      setActionError(err.response?.data?.error || 'Failed to cancel subscription.');
    }
  });

  const handlePlanAction = (targetPlan) => {
    setActionError('');
    setActionSuccess('');

    if (!activeSub) {
      purchaseMutation.mutate(targetPlan);
      return;
    }

    const planRank = { BASIC: 1, STANDARD: 2, PREMIUM: 3 };
    const currentRank = planRank[activeSub.plan] || 0;
    const targetRank = planRank[targetPlan] || 0;

    if (targetRank > currentRank) {
      upgradeMutation.mutate(targetPlan);
    } else if (targetRank < currentRank) {
      setConfirmModal({
        isOpen: true,
        title: 'Downgrade Subscription',
        message: `Are you sure you want to downgrade to ${targetPlan}? This may restrict access to standard/premium features.`,
        action: () => downgradeMutation.mutate(targetPlan)
      });
    }
  };

  const handleRenew = () => {
    setActionError('');
    setActionSuccess('');
    renewMutation.mutate();
  };

  const handleCancel = () => {
    setActionError('');
    setActionSuccess('');
    setConfirmModal({
      isOpen: true,
      title: 'Cancel Subscription',
      message: 'Are you sure you want to cancel your active subscription? You will lose premium benefits after the end date.',
      action: () => cancelMutation.mutate()
    });
  };

  const planRank = { BASIC: 1, STANDARD: 2, PREMIUM: 3 };
  const currentPlan = activeSub?.is_active ? activeSub.plan : null;

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Billing & Subscriptions</h2>
          <p className="text-gray-500 mt-1">Select tiers, manage active subscriptions, and view invoices.</p>
        </div>
      </div>

      {/* Select PG dropdown (Always render, but OWNER can switch PGs) */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 max-w-md">
        <label className="block text-sm font-semibold text-gray-700 mb-2">Select PG Accommodation</label>
        <select
          value={selectedPg}
          onChange={(e) => {
            setSelectedPg(e.target.value);
            setActionError('');
            setActionSuccess('');
          }}
          disabled={!isOwner && pgs?.length <= 1}
          className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
        >
          <option value="" disabled>-- Select PG --</option>
          {pgs?.map(pg => (
            <option key={pg.id} value={pg.id}>{pg.name}</option>
          ))}
        </select>
      </div>

      {actionError && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2">
          <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
          <span className="text-sm font-medium">{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-lg flex items-center gap-2">
          <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          <span className="text-sm font-medium">{actionSuccess}</span>
        </div>
      )}

      {selectedPg && (
        <div className="space-y-8">
          {/* Active Subscription Overview Card */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Current Subscription</span>
                <div className="flex items-center gap-3">
                  <h3 className="text-2xl font-bold text-gray-900">
                    {activeSub?.is_active ? `${activeSub.plan} Tier` : 'No Active Subscription'}
                  </h3>
                  {activeSub?.is_active && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-200">
                      Active
                    </span>
                  )}
                  {activeSub && !activeSub.is_active && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200">
                      {activeSub.status}
                    </span>
                  )}
                </div>
                {activeSub && (
                  <p className="text-sm text-gray-500">
                    Renews/Expires on: <strong>{new Date(activeSub.end_date).toLocaleDateString()}</strong> (Started on: {new Date(activeSub.start_date).toLocaleDateString()})
                  </p>
                )}
              </div>

              {activeSub?.is_active && (
                <div className="flex flex-wrap gap-3 w-full md:w-auto">
                  <button
                    onClick={handleRenew}
                    disabled={renewMutation.isPending}
                    className="flex-1 md:flex-initial px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold text-sm rounded-lg shadow-sm transition"
                  >
                    {renewMutation.isPending ? 'Renewing...' : 'Renew (Add 30 Days)'}
                  </button>
                  {activeSub.status !== 'CANCELLED' && (
                    <button
                      onClick={handleCancel}
                      disabled={cancelMutation.isPending}
                      className="flex-1 md:flex-initial px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold text-sm rounded-lg shadow-sm transition"
                    >
                      {cancelMutation.isPending ? 'Cancelling...' : 'Cancel Subscription'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Pricing Plans Tiers Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {PLANS.map((plan) => {
              const isActive = currentPlan === plan.name;
              const isDowngrade = activeSub && planRank[plan.name] < planRank[activeSub.plan];
              const isUpgrade = activeSub && planRank[plan.name] > planRank[activeSub.plan];

              let actionBtnText = 'Get Started';
              if (isActive) actionBtnText = 'Current Plan';
              else if (isUpgrade) actionBtnText = 'Upgrade Tier';
              else if (isDowngrade) actionBtnText = 'Downgrade Tier';

              return (
                <div
                  key={plan.name}
                  className={`flex flex-col bg-white rounded-2xl border p-8 shadow-sm transition duration-200 hover:shadow-md ${plan.bgClass} relative`}
                >
                  {isActive && (
                    <span className="absolute -top-3.5 right-6 inline-flex items-center px-3 py-1 rounded-full text-xs font-bold tracking-wide border bg-indigo-600 text-white border-indigo-700 shadow">
                      Current Active Plan
                    </span>
                  )}
                  <div className="space-y-4 flex-1">
                    <div className="flex justify-between items-center">
                      <span className={`px-3 py-0.5 rounded-full text-xs font-bold border ${plan.badgeClass}`}>
                        {plan.label}
                      </span>
                    </div>
                    <div className="flex items-baseline">
                      <span className="text-4xl font-extrabold text-gray-900">{plan.price}</span>
                      <span className="text-gray-500 ml-1">/month</span>
                    </div>
                    <p className="text-sm text-gray-600">{plan.description}</p>
                    
                    <div className="border-t border-gray-100 pt-6">
                      <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Included Features</h4>
                      <ul className="space-y-3">
                        {plan.features.map((feat, idx) => (
                          <li key={idx} className="flex items-start text-sm text-gray-700">
                            <svg className="w-5 h-5 text-indigo-500 mr-2.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-8">
                    <button
                      onClick={() => handlePlanAction(plan.name)}
                      disabled={isActive || purchaseMutation.isPending || upgradeMutation.isPending || downgradeMutation.isPending}
                      className={`w-full py-3 px-4 rounded-xl font-bold text-sm shadow-sm transition ${
                        isActive
                          ? 'bg-gray-100 text-gray-400 cursor-default border border-gray-200 shadow-none'
                          : plan.btnClass
                      }`}
                    >
                      {actionBtnText}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Billing Transaction History Trail */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900">Billing History & Invoices</h3>
              <p className="text-xs text-gray-400 mt-1">Audit log of all plans purchased, upgraded, downgraded, or renewed.</p>
            </div>
            <div className="overflow-x-auto">
              {pgHistory.length === 0 ? (
                <div className="p-8 text-center text-gray-400 italic">No transactions recorded for this PG yet.</div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200 text-sm text-left">
                  <thead className="bg-gray-50 text-gray-500 font-semibold uppercase tracking-wider text-xs">
                    <tr>
                      <th className="px-6 py-4">Transaction Date</th>
                      <th className="px-6 py-4">Action</th>
                      <th className="px-6 py-4">Target Plan</th>
                      <th className="px-6 py-4">Amount Charged</th>
                      <th className="px-6 py-4">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200 text-gray-700 font-medium">
                    {pgHistory.map((history) => (
                      <tr key={history.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                          {new Date(history.timestamp).toLocaleString()}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            history.action === 'PURCHASE' ? 'bg-green-100 text-green-800' :
                            history.action === 'UPGRADE' ? 'bg-indigo-100 text-indigo-800' :
                            history.action === 'RENEW' ? 'bg-sky-100 text-sky-800' :
                            history.action === 'CANCEL' ? 'bg-rose-100 text-rose-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {history.action}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-bold">{history.plan}</td>
                        <td className="px-6 py-4 font-bold text-gray-900">
                          ₹{parseFloat(history.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-6 py-4 text-gray-500 max-w-xs truncate">
                          {history.notes || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal 
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={() => {
          if (confirmModal.action) confirmModal.action();
          setConfirmModal({ ...confirmModal, isOpen: false });
        }}
        onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })}
      />
    </div>
  );
};

export default BillingPage;
