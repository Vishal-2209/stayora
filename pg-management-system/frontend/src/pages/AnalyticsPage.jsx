import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { 
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import api from '../services/api';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

const TABS = ['Overview', 'Attendance', 'Meals', 'Inventory', 'Residents', 'Billing'];

const AnalyticsPage = () => {
  const [selectedPg, setSelectedPg] = useState('');
  const [activeTab, setActiveTab] = useState('Overview');

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const { data: overviewStats, isLoading: loadingOverview } = useQuery({
    queryKey: ['analytics_overview', selectedPg],
    queryFn: () => api.get(`/analytics/dashboard/?pg_id=${selectedPg}`).then(res => res.data),
    enabled: activeTab === 'Overview'
  });

  const { data: attendanceStats, isLoading: loadingAttendance } = useQuery({
    queryKey: ['analytics_attendance', selectedPg],
    queryFn: () => api.get(`/analytics/reports/attendance/?pg_id=${selectedPg}`).then(res => res.data),
    enabled: activeTab === 'Attendance'
  });

  const { data: mealStats, isLoading: loadingMeals } = useQuery({
    queryKey: ['analytics_meals', selectedPg],
    queryFn: () => api.get(`/analytics/reports/meals/?pg_id=${selectedPg}`).then(res => res.data),
    enabled: activeTab === 'Meals'
  });

  const { data: inventoryStats, isLoading: loadingInventory } = useQuery({
    queryKey: ['analytics_inventory', selectedPg],
    queryFn: () => api.get(`/analytics/reports/inventory/?pg_id=${selectedPg}`).then(res => res.data),
    enabled: activeTab === 'Inventory'
  });

  const { data: residentStats, isLoading: loadingResidents } = useQuery({
    queryKey: ['analytics_residents', selectedPg],
    queryFn: () => api.get(`/analytics/reports/residents/?pg_id=${selectedPg}`).then(res => res.data),
    enabled: activeTab === 'Residents'
  });

  const { data: billingStats, isLoading: loadingBilling } = useQuery({
    queryKey: ['analytics_billing', selectedPg],
    queryFn: () => api.get(`/analytics/reports/billing/?pg_id=${selectedPg}`).then(res => res.data),
    enabled: activeTab === 'Billing'
  });

  const renderOverviewTab = () => {
    if (loadingOverview) return <div>Loading...</div>;
    return (
      <div className="space-y-8 animate-fade-in">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-indigo-500 hover:shadow-lg transition-shadow">
            <h3 className="text-gray-500 text-sm font-medium">Active Residents</h3>
            <p className="mt-2 text-3xl font-bold text-gray-900">{overviewStats?.total_residents}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-green-500 hover:shadow-lg transition-shadow">
            <h3 className="text-gray-500 text-sm font-medium">Occupancy Rate</h3>
            <p className="mt-2 text-3xl font-bold text-gray-900">{overviewStats?.occupancy_rate}%</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-red-500 hover:shadow-lg transition-shadow">
            <h3 className="text-gray-500 text-sm font-medium">Low Stock Items</h3>
            <p className="mt-2 text-3xl font-bold text-red-600">{overviewStats?.low_stock_count}</p>
          </div>
        </div>
      </div>
    );
  };

  const renderAttendanceTab = () => {
    if (loadingAttendance) return <div>Loading...</div>;
    return (
      <div className="bg-white p-6 rounded-lg shadow hover:shadow-md transition-shadow">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">7-Day Attendance Scans (Entry vs Exit)</h3>
        <div className="h-96 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={attendanceStats?.weekly_trend} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorEntry" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8884d8" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#8884d8" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorExit" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#82ca9d" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#82ca9d" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
              <Legend />
              <Area type="monotone" dataKey="entry" stroke="#8884d8" fillOpacity={1} fill="url(#colorEntry)" name="Entries" />
              <Area type="monotone" dataKey="exit" stroke="#82ca9d" fillOpacity={1} fill="url(#colorExit)" name="Exits" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderMealsTab = () => {
    if (loadingMeals) return <div>Loading...</div>;
    return (
      <div className="bg-white p-6 rounded-lg shadow hover:shadow-md transition-shadow">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">7-Day Meal Consumption Trend</h3>
        <div className="h-96 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={mealStats?.weekly_trend} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
              <Legend />
              <Bar dataKey="breakfast" stackId="a" fill="#3B82F6" name="Breakfast" radius={[0, 0, 4, 4]} />
              <Bar dataKey="lunch" stackId="a" fill="#10B981" name="Lunch" />
              <Bar dataKey="dinner" stackId="a" fill="#F59E0B" name="Dinner" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderInventoryTab = () => {
    if (loadingInventory) return <div>Loading...</div>;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-lg shadow hover:shadow-md transition-shadow">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Inventory Health Indicator</h3>
          <div className="flex flex-col items-center justify-center h-64">
            <div className={`text-6xl font-bold ${inventoryStats?.health_score < 50 ? 'text-red-500' : 'text-green-500'}`}>
              {inventoryStats?.health_score}%
            </div>
            <p className="text-gray-500 mt-2 font-medium">Overall Stock Health</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow hover:shadow-md transition-shadow">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Stock Status Distribution</h3>
          <div className="h-64 w-full flex justify-center items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[
                    { name: 'Healthy', value: inventoryStats?.healthy_items || 0 },
                    { name: 'Critical', value: inventoryStats?.critical_items || 0 }
                  ]}
                  cx="50%" cy="50%" innerRadius={70} outerRadius={100} paddingAngle={5} dataKey="value"
                  label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  <Cell fill="#10B981" />
                  <Cell fill="#EF4444" />
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  const renderResidentsTab = () => {
    if (loadingResidents) return <div>Loading...</div>;
    const data = [
      { name: 'Active', value: residentStats?.active_residents || 0 },
      { name: 'Inactive', value: residentStats?.inactive_residents || 0 }
    ];
    return (
      <div className="bg-white p-6 rounded-lg shadow hover:shadow-md transition-shadow">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Resident Status Distribution</h3>
        <div className="h-96 w-full flex justify-center items-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} cx="50%" cy="50%" outerRadius={140} fill="#8884d8" dataKey="value" label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}>
                <Cell fill="#3B82F6" />
                <Cell fill="#9CA3AF" />
              </Pie>
              <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
              <Legend verticalAlign="bottom" height={36} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderBillingTab = () => {
    if (loadingBilling) return <div>Loading...</div>;
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg shadow-lg p-6 text-white transform transition hover:-translate-y-1">
          <h3 className="text-indigo-100 text-sm font-medium uppercase tracking-wider">Monthly Recurring Revenue (MRR)</h3>
          <p className="mt-4 text-4xl font-extrabold tracking-tight">₹{billingStats?.mrr?.toLocaleString()}</p>
          <div className="mt-6 flex gap-6 text-sm font-medium bg-white/10 rounded-lg p-3">
            <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-400"></div>{billingStats?.active_subscriptions} Active</span>
            <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-400"></div>{billingStats?.cancelled_subscriptions} Cancelled</span>
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow hover:shadow-md transition-shadow">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Subscription Plan Distribution</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={billingStats?.plan_distribution} margin={{ top: 20, right: 30, left: 20, bottom: 5 }} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false}/>
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} />
                <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="value" fill="#6366f1" barSize={30} radius={[0, 4, 4, 0]}>
                  {billingStats?.plan_distribution?.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  const handleExport = async (format) => {
    try {
      const response = await api.get(`analytics/export/`, {
        params: {
          type: activeTab.toLowerCase(),
          file_format: format,
          pg_id: selectedPg
        },
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      
      const extension = format === 'excel' ? 'xlsx' : format;
      const dateStr = new Date().toISOString().split('T')[0];
      link.setAttribute('download', `${activeTab.toLowerCase()}_report_${dateStr}.${extension}`);
      
      document.body.appendChild(link);
      link.click();
      
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export data. Please try again.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto pb-10">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-8 gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 tracking-tight">Analytics & Reports</h2>
          <p className="text-gray-500 mt-1">Detailed insights across all operational modules.</p>
        </div>
        <div className="flex items-center gap-4">
          {activeTab !== 'Overview' && (
            <div className="flex bg-white rounded-lg shadow-sm border border-gray-300 overflow-hidden">
              <span className="px-3 py-2 bg-gray-50 text-gray-500 text-sm font-medium border-r border-gray-300">
                Export
              </span>
              <button 
                onClick={() => handleExport('csv')}
                className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 hover:text-indigo-600 transition-colors border-r border-gray-300"
              >
                CSV
              </button>
              <button 
                onClick={() => handleExport('excel')}
                className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 hover:text-indigo-600 transition-colors border-r border-gray-300"
              >
                Excel
              </button>
              <button 
                onClick={() => handleExport('pdf')}
                className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 hover:text-indigo-600 transition-colors"
              >
                PDF
              </button>
            </div>
          )}
          <div className="w-64">
            <select 
              value={selectedPg} 
              onChange={(e) => setSelectedPg(e.target.value)} 
              className="w-full px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors bg-white"
            >
              <option value="">All PGs (Network View)</option>
              {pgs?.map(pg => (
                <option key={pg.id} value={pg.id}>{pg.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="border-b border-gray-200 mb-8 bg-white px-4 rounded-t-lg shadow-sm">
        <nav className="-mb-px flex space-x-8 overflow-x-auto" aria-label="Tabs">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`
                whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-all duration-200
                ${activeTab === tab 
                  ? 'border-indigo-500 text-indigo-600' 
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}
              `}
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>

      <div className="min-h-[400px]">
        {activeTab === 'Overview' && renderOverviewTab()}
        {activeTab === 'Attendance' && renderAttendanceTab()}
        {activeTab === 'Meals' && renderMealsTab()}
        {activeTab === 'Inventory' && renderInventoryTab()}
        {activeTab === 'Residents' && renderResidentsTab()}
        {activeTab === 'Billing' && renderBillingTab()}
      </div>
    </div>
  );
};

export default AnalyticsPage;
