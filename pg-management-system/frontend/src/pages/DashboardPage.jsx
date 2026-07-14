import { useQuery } from '@tanstack/react-query';
import useAuthStore from '../store/useAuthStore';
import api from '../services/api';
import { useState } from 'react';
import { Link } from 'react-router-dom';

const DashboardPage = () => {
  const user = useAuthStore(state => state.user);
  const isChefOrManager = ['CHEF', 'MANAGER', 'OWNER'].includes(user?.role);
  const [pgId, setPgId] = useState('');

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data),
    enabled: isChefOrManager
  });

  const { data: prediction } = useQuery({
    queryKey: ['meal_prediction', pgId],
    queryFn: () => api.get(`/analytics/meal-prediction/?pg_id=${pgId}`).then(res => res.data),
    enabled: isChefOrManager
  });

  const quickActions = [
    { name: 'Add Resident', path: '/residents/new', color: 'text-indigo-600 bg-indigo-50' },
    { name: 'Attendance', path: '/attendance', color: 'text-emerald-600 bg-emerald-50' },
    { name: 'Add PG', path: '/pgs/new', color: 'text-violet-600 bg-violet-50' },
    { name: 'Billing', path: '/billing', color: 'text-amber-600 bg-amber-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">Welcome back, {user?.first_name || user?.username}</p>
        </div>
        <span className="text-xs text-gray-400 hidden sm:block">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </span>
      </div>

      {['OWNER', 'MANAGER'].includes(user?.role) && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {quickActions.map((a) => (
            <Link key={a.name} to={a.path} className="card p-4 hover:bg-gray-50 transition text-center group">
              <div className={`w-9 h-9 rounded-lg ${a.color} flex items-center justify-center mx-auto mb-2.5 group-hover:scale-105 transition`}>
                <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
              </div>
              <span className="text-sm font-medium text-gray-700">{a.name}</span>
            </Link>
          ))}
        </div>
      )}

      {isChefOrManager && (
        <div className="card">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Meal Prediction</h2>
            <select
              value={pgId}
              onChange={(e) => setPgId(e.target.value)}
              className="text-sm border border-gray-300 rounded-md px-2.5 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-gray-900 focus:border-gray-900"
            >
              <option value="">All PGs</option>
              {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
            </select>
          </div>

          {prediction ? (
            <div className="grid grid-cols-3 divide-x divide-gray-100">
              <div className="p-5 text-center">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Breakfast</p>
                <p className="text-3xl font-bold text-gray-900">{prediction.breakfast_attendance}</p>
                <p className="text-xs text-gray-400 mt-1">Actual</p>
              </div>
              <div className="p-5 text-center">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Lunch</p>
                <p className="text-3xl font-bold text-gray-900">{prediction.predicted_lunch}</p>
                <p className="text-xs text-gray-400 mt-1">90% of breakfast</p>
              </div>
              <div className="p-5 text-center">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Dinner</p>
                <p className="text-3xl font-bold text-gray-900">{prediction.predicted_dinner}</p>
                <p className="text-xs text-gray-400 mt-1">80% of breakfast</p>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-gray-400">Select a PG to view predictions</div>
          )}
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
