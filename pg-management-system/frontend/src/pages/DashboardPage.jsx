import { useQuery } from '@tanstack/react-query';
import useAuthStore from '../store/useAuthStore';
import api from '../services/api';
import { useState } from 'react';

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
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800">Dashboard</h2>
      <p className="text-gray-600">Welcome back, {user?.username} ({user?.role})!</p>

      {isChefOrManager && (
        <div className="bg-white p-6 rounded-lg shadow mt-6">
          <h3 className="text-xl font-bold mb-4">Meal Headcount Prediction</h3>
          
          <div className="mb-4 max-w-sm">
            <label className="block text-sm font-medium">Select PG to view predictions</label>
            <select value={pgId} onChange={(e) => setPgId(e.target.value)} className="mt-1 block w-full px-3 py-2 border rounded-md">
              <option value="">All PGs</option>
              {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
            </select>
          </div>

          {prediction && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <h4 className="text-lg font-semibold text-blue-800">Today's Breakfast</h4>
                <p className="text-3xl font-bold text-blue-600 mt-2">{prediction.breakfast_attendance}</p>
                <p className="text-sm text-blue-600 mt-1">Actual Attendance</p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                <h4 className="text-lg font-semibold text-green-800">Predicted Lunch</h4>
                <p className="text-3xl font-bold text-green-600 mt-2">{prediction.predicted_lunch}</p>
                <p className="text-sm text-green-600 mt-1">Est. 90% of Breakfast</p>
              </div>
              <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                <h4 className="text-lg font-semibold text-purple-800">Predicted Dinner</h4>
                <p className="text-3xl font-bold text-purple-600 mt-2">{prediction.predicted_dinner}</p>
                <p className="text-sm text-purple-600 mt-1">Est. 80% of Breakfast</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
