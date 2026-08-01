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
    { 
      name: 'Add Resident', 
      path: '/residents/new', 
      color: 'text-indigo-600 bg-indigo-50',
      icon: <path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
    },
    { 
      name: 'Attendance', 
      path: '/attendance', 
      color: 'text-emerald-600 bg-emerald-50',
      icon: <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z" />
    },
    { 
      name: 'Add PG', 
      path: '/pgs/new', 
      color: 'text-violet-600 bg-violet-50',
      icon: <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
    },
    { 
      name: 'Billing', 
      path: '/billing', 
      color: 'text-amber-600 bg-amber-50',
      icon: <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V4.225c0-.754-.726-1.294-1.453-1.096A60.07 60.07 0 012.25 5.25m2.25 3h15m-15 4.5h15m-15 4.5h15" />
    },
  ];

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold bg-gradient-to-r from-gray-900 to-gray-500 bg-clip-text text-transparent">
            Dashboard
          </h1>
          <p className="text-sm text-gray-500 mt-1 font-medium">
            Welcome back, {user?.first_name || user?.username}
          </p>
        </div>
        <span className="text-sm font-medium text-gray-400 hidden sm:block bg-white px-4 py-1.5 rounded-full border border-gray-100 shadow-sm">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </span>
      </div>

      {['OWNER', 'MANAGER'].includes(user?.role) && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {quickActions.map((a) => (
            <Link key={a.name} to={a.path} className="card p-5 text-center group cursor-pointer block">
              <div className={`w-12 h-12 rounded-xl ${a.color} flex items-center justify-center mx-auto mb-3 shadow-sm group-hover:scale-110 transition-transform duration-300`}>
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  {a.icon}
                </svg>
              </div>
              <span className="text-sm font-semibold text-gray-800">{a.name}</span>
            </Link>
          ))}
        </div>
      )}

      {isChefOrManager && (
        <div className="card overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white">
            <h2 className="text-base font-bold text-gray-900">Meal Prediction</h2>
            <select
              value={pgId}
              onChange={(e) => setPgId(e.target.value)}
              className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-gray-50 text-gray-700 font-medium hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 transition-colors cursor-pointer"
            >
              <option value="">All PGs</option>
              {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
            </select>
          </div>

          {prediction ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 p-6 bg-gray-50/50">
              <div className="p-6 text-center bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                <p className="text-xs font-bold text-orange-500 uppercase tracking-wider mb-3 flex items-center justify-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" /></svg>
                  Breakfast
                </p>
                <p className="text-5xl font-black text-gray-900 tracking-tight">{prediction.breakfast_attendance}</p>
                <p className="text-xs text-gray-500 mt-2 font-medium bg-orange-50 text-orange-700 py-1 px-3 rounded-full inline-block">Actual Count</p>
              </div>
              <div className="p-6 text-center bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                <p className="text-xs font-bold text-sky-500 uppercase tracking-wider mb-3 flex items-center justify-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" /></svg>
                  Lunch
                </p>
                <p className="text-5xl font-black text-gray-900 tracking-tight">{prediction.predicted_lunch}</p>
                <p className="text-xs text-gray-500 mt-2 font-medium bg-sky-50 text-sky-700 py-1 px-3 rounded-full inline-block">Predicted (90%)</p>
              </div>
              <div className="p-6 text-center bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                <p className="text-xs font-bold text-indigo-500 uppercase tracking-wider mb-3 flex items-center justify-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" /></svg>
                  Dinner
                </p>
                <p className="text-5xl font-black text-gray-900 tracking-tight">{prediction.predicted_dinner}</p>
                <p className="text-xs text-gray-500 mt-2 font-medium bg-indigo-50 text-indigo-700 py-1 px-3 rounded-full inline-block">Predicted (80%)</p>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center flex flex-col items-center justify-center">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-gray-500">Select a PG from the dropdown to view meal predictions</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
