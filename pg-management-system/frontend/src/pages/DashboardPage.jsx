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

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Dashboard</h2>
        <p className="text-gray-600 mt-1 text-lg">Welcome back, {user?.username}. Here's what's happening today.</p>
      </div>

      {/* Quick Actions (Owner/Manager friendly) */}
      {['OWNER', 'MANAGER'].includes(user?.role) && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link to="/residents/new" className="bg-white subtle-shadow p-4 rounded-xl border border-gray-100 hover:border-indigo-300 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mb-3 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"></path></svg>
            </div>
            <span className="font-semibold text-gray-800">Add Resident</span>
          </Link>
          <Link to="/attendance" className="bg-white subtle-shadow p-4 rounded-xl border border-gray-100 hover:border-green-300 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group">
            <div className="w-12 h-12 bg-green-50 text-green-600 rounded-full flex items-center justify-center mb-3 group-hover:bg-green-600 group-hover:text-white transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            </div>
            <span className="font-semibold text-gray-800">Attendance</span>
          </Link>
          <Link to="/pgs/new" className="bg-white subtle-shadow p-4 rounded-xl border border-gray-100 hover:border-purple-300 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group">
            <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mb-3 group-hover:bg-purple-600 group-hover:text-white transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
            </div>
            <span className="font-semibold text-gray-800">Add PG</span>
          </Link>
          <Link to="/billing" className="bg-white subtle-shadow p-4 rounded-xl border border-gray-100 hover:border-orange-300 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group">
            <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-full flex items-center justify-center mb-3 group-hover:bg-orange-600 group-hover:text-white transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2zM10 8.5a.5.5 0 11-1 0 .5.5 0 011 0zm5 5a.5.5 0 11-1 0 .5.5 0 011 0z"></path></svg>
            </div>
            <span className="font-semibold text-gray-800">Billing</span>
          </Link>
        </div>
      )}

      {isChefOrManager && (
        <div className="bg-white p-8 rounded-2xl subtle-shadow border border-gray-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
            <h3 className="text-xl font-bold text-gray-800 tracking-tight">Meal Headcount Prediction</h3>
            <div className="w-full md:w-64">
              <select value={pgId} onChange={(e) => setPgId(e.target.value)} className="block w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 bg-gray-50">
                <option value="">All PGs Overview</option>
                {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
              </select>
            </div>
          </div>

          {prediction ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
              <div className="bg-blue-50/50 p-6 rounded-xl border border-blue-100 hover:shadow-md transition-shadow">
                <h4 className="text-lg font-semibold text-blue-800">Today's Breakfast</h4>
                <p className="text-4xl font-extrabold text-blue-600 mt-2">{prediction.breakfast_attendance}</p>
                <p className="text-sm font-medium text-blue-600 mt-1 opacity-80">Actual Attendance</p>
              </div>
              <div className="bg-green-50/50 p-6 rounded-xl border border-green-100 hover:shadow-md transition-shadow">
                <h4 className="text-lg font-semibold text-green-800">Predicted Lunch</h4>
                <p className="text-4xl font-extrabold text-green-600 mt-2">{prediction.predicted_lunch}</p>
                <p className="text-sm font-medium text-green-600 mt-1 opacity-80">Est. 90% of Breakfast</p>
              </div>
              <div className="bg-purple-50/50 p-6 rounded-xl border border-purple-100 hover:shadow-md transition-shadow">
                <h4 className="text-lg font-semibold text-purple-800">Predicted Dinner</h4>
                <p className="text-4xl font-extrabold text-purple-600 mt-2">{prediction.predicted_dinner}</p>
                <p className="text-sm font-medium text-purple-600 mt-1 opacity-80">Est. 80% of Breakfast</p>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              Loading predictions...
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
