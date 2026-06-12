import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import api from '../services/api';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

const AnalyticsPage = () => {
  const [selectedPg, setSelectedPg] = useState('');

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const { data: stats, isLoading, isError } = useQuery({
    queryKey: ['analytics', selectedPg],
    queryFn: () => api.get(`/analytics/dashboard/?pg_id=${selectedPg}`).then(res => res.data)
  });

  if (isLoading) return <div className="p-6">Loading analytics...</div>;
  if (isError) return <div className="p-6 text-red-500">Failed to load analytics data.</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Analytics Dashboard</h2>
        <div className="w-64">
          <select 
            value={selectedPg} 
            onChange={(e) => setSelectedPg(e.target.value)} 
            className="w-full px-4 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All PGs</option>
            {pgs?.map(pg => (
              <option key={pg.id} value={pg.id}>{pg.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow p-6 border-l-4 border-indigo-500">
          <h3 className="text-gray-500 text-sm font-medium">Active Residents</h3>
          <p className="mt-2 text-3xl font-bold text-gray-900">{stats?.total_residents}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6 border-l-4 border-green-500">
          <h3 className="text-gray-500 text-sm font-medium">Occupancy Rate</h3>
          <p className="mt-2 text-3xl font-bold text-gray-900">{stats?.occupancy_rate}%</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6 border-l-4 border-red-500">
          <h3 className="text-gray-500 text-sm font-medium">Low Stock Items</h3>
          <p className="mt-2 text-3xl font-bold text-red-600">{stats?.low_stock_count}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Weekly Trend Chart */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">7-Day Attendance Trend</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats?.weekly_trend} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{fontSize: 12}} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="attendances" stroke="#4f46e5" strokeWidth={3} dot={{r: 4}} activeDot={{r: 6}} name="Meals Taken" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Meal Distribution Chart */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Today's Meal Distribution</h3>
          <div className="h-80 w-full flex justify-center items-center">
            {stats?.meal_distribution?.every(m => m.value === 0) ? (
              <p className="text-gray-500">No meal attendances recorded today.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats?.meal_distribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                    label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {stats?.meal_distribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36}/>
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;
