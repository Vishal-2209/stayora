import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { 
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import toast from 'react-hot-toast';
import api from '../services/api';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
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
    if (loadingOverview) return <div className="flex justify-center p-12 text-indigo-500 font-medium animate-pulse">Loading overview data...</div>;
    return (
      <div className="space-y-8 animate-fade-in-up">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-2xl shadow-lg p-6 text-white transform transition hover:-translate-y-1 hover:shadow-xl">
            <div className="flex justify-between items-center">
              <h3 className="text-indigo-100 text-sm font-medium uppercase tracking-wider">Active Residents</h3>
              <div className="p-2 bg-white/20 rounded-lg">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
              </div>
            </div>
            <p className="mt-4 text-4xl font-extrabold tracking-tight">{overviewStats?.total_residents || 0}</p>
          </div>
          
          <div className="bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-2xl shadow-lg p-6 text-white transform transition hover:-translate-y-1 hover:shadow-xl">
            <div className="flex justify-between items-center">
              <h3 className="text-emerald-100 text-sm font-medium uppercase tracking-wider">Occupancy Rate</h3>
              <div className="p-2 bg-white/20 rounded-lg">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
              </div>
            </div>
            <p className="mt-4 text-4xl font-extrabold tracking-tight">{overviewStats?.occupancy_rate || 0}%</p>
          </div>

          <div className="bg-gradient-to-br from-rose-400 to-rose-600 rounded-2xl shadow-lg p-6 text-white transform transition hover:-translate-y-1 hover:shadow-xl">
            <div className="flex justify-between items-center">
              <h3 className="text-rose-100 text-sm font-medium uppercase tracking-wider">Low Stock Items</h3>
              <div className="p-2 bg-white/20 rounded-lg">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
            </div>
            <p className="mt-4 text-4xl font-extrabold tracking-tight">{overviewStats?.low_stock_count || 0}</p>
          </div>
        </div>
      </div>
    );
  };

  const renderAttendanceTab = () => {
    if (loadingAttendance) return <div className="flex justify-center p-12 text-indigo-500 font-medium animate-pulse">Loading attendance data...</div>;
    return (
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 animate-fade-in-up">
        <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
          <span className="w-2 h-8 bg-indigo-500 rounded-full mr-3"></span>
          7-Day Attendance Scans (Entry vs Exit)
        </h3>
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={attendanceStats?.weekly_trend} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorEntry" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorExit" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
              <XAxis dataKey="date" stroke="#9ca3af" tick={{fill: '#6b7280'}} axisLine={false} tickLine={false} />
              <YAxis stroke="#9ca3af" tick={{fill: '#6b7280'}} axisLine={false} tickLine={false} />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)' }} 
                itemStyle={{ fontWeight: 600 }}
              />
              <Legend iconType="circle" />
              <Area type="monotone" dataKey="entry" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorEntry)" name="Entries" />
              <Area type="monotone" dataKey="exit" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorExit)" name="Exits" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderMealsTab = () => {
    if (loadingMeals) return <div className="flex justify-center p-12 text-indigo-500 font-medium animate-pulse">Loading meals data...</div>;
    return (
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 animate-fade-in-up">
        <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
          <span className="w-2 h-8 bg-amber-500 rounded-full mr-3"></span>
          7-Day Meal Consumption Trend
        </h3>
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={mealStats?.weekly_trend} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
              <XAxis dataKey="date" stroke="#9ca3af" tick={{fill: '#6b7280'}} axisLine={false} tickLine={false} />
              <YAxis stroke="#9ca3af" tick={{fill: '#6b7280'}} axisLine={false} tickLine={false} />
              <Tooltip 
                cursor={{fill: '#f3f4f6'}} 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} 
              />
              <Legend iconType="circle" />
              <Bar dataKey="breakfast" stackId="a" fill="#6366f1" name="Breakfast" />
              <Bar dataKey="lunch" stackId="a" fill="#10b981" name="Lunch" />
              <Bar dataKey="dinner" stackId="a" fill="#f59e0b" name="Dinner" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderInventoryTab = () => {
    if (loadingInventory) return <div className="flex justify-center p-12 text-indigo-500 font-medium animate-pulse">Loading inventory data...</div>;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-fade-in-up">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
            <span className="w-2 h-8 bg-rose-500 rounded-full mr-3"></span>
            Inventory Health
          </h3>
          <div className="flex flex-col items-center justify-center h-64">
            <div className={`text-7xl font-extrabold ${inventoryStats?.health_score < 50 ? 'text-rose-500' : 'text-emerald-500'}`}>
              {inventoryStats?.health_score || 0}%
            </div>
            <p className="text-gray-500 mt-3 font-medium uppercase tracking-wide text-sm">Overall Stock Health</p>
          </div>
        </div>
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
            <span className="w-2 h-8 bg-sky-500 rounded-full mr-3"></span>
            Stock Status
          </h3>
          <div className="h-64 w-full flex justify-center items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[
                    { name: 'Healthy', value: inventoryStats?.healthy_items || 0 },
                    { name: 'Critical', value: inventoryStats?.critical_items || 0 }
                  ]}
                  cx="50%" cy="50%" innerRadius={70} outerRadius={95} paddingAngle={5} dataKey="value"
                  label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  <Cell fill="#10b981" />
                  <Cell fill="#f43f5e" />
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  const renderResidentsTab = () => {
    if (loadingResidents) return <div className="flex justify-center p-12 text-indigo-500 font-medium animate-pulse">Loading resident data...</div>;
    const data = [
      { name: 'Active', value: residentStats?.active_residents || 0 },
      { name: 'Inactive', value: residentStats?.inactive_residents || 0 }
    ];
    return (
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 animate-fade-in-up">
        <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
          <span className="w-2 h-8 bg-indigo-500 rounded-full mr-3"></span>
          Resident Status Distribution
        </h3>
        <div className="h-96 w-full flex justify-center items-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} cx="50%" cy="50%" innerRadius={100} outerRadius={140} dataKey="value" paddingAngle={2} label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}>
                <Cell fill="#6366f1" />
                <Cell fill="#94a3b8" />
              </Pie>
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
              <Legend verticalAlign="bottom" height={36} iconType="circle" />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderBillingTab = () => {
    if (loadingBilling) return <div className="flex justify-center p-12 text-indigo-500 font-medium animate-pulse">Loading billing data...</div>;
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-fade-in-up">
        <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-2xl shadow-lg p-8 text-white">
          <h3 className="text-indigo-200 text-sm font-semibold uppercase tracking-widest mb-2">Monthly Recurring Revenue</h3>
          <p className="text-5xl font-extrabold tracking-tight mb-8">₹{(billingStats?.mrr || 0).toLocaleString()}</p>
          <div className="flex gap-6 text-sm font-medium bg-black/10 rounded-xl p-4">
            <span className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
              <span className="text-xl font-bold">{billingStats?.active_subscriptions || 0}</span> Active
            </span>
            <span className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-rose-400"></div>
              <span className="text-xl font-bold">{billingStats?.cancelled_subscriptions || 0}</span> Cancelled
            </span>
          </div>
        </div>
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
            <span className="w-2 h-8 bg-purple-500 rounded-full mr-3"></span>
            Plan Distribution
          </h3>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={billingStats?.plan_distribution} margin={{ top: 0, right: 30, left: 20, bottom: 0 }} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f3f4f6" />
                <XAxis type="number" axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{fill: '#4b5563', fontWeight: 500}} />
                <Tooltip cursor={{fill: '#f3f4f6'}} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="value" barSize={24} radius={[0, 12, 12, 0]}>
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
      
      toast.success(`${format.toUpperCase()} report exported successfully.`);
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export data. Please try again.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:justify-between md:items-end mb-10 gap-6">
        <div>
          <h2 className="text-4xl font-extrabold text-gray-900 tracking-tight">Analytics & Insights</h2>
          <p className="text-gray-500 mt-2 text-lg">Comprehensive metrics across your properties.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-4">
          <div className="w-64">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Filter by Property</label>
            <select 
              value={selectedPg} 
              onChange={(e) => setSelectedPg(e.target.value)} 
              className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow font-medium"
            >
              <option value="">All PGs (Network View)</option>
              {pgs?.map(pg => (
                <option key={pg.id} value={pg.id}>{pg.name}</option>
              ))}
            </select>
          </div>
          {activeTab !== 'Overview' && (
            <div className="flex bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden self-end h-[46px]">
              <span className="px-4 py-3 bg-gray-50 text-gray-500 text-xs font-bold uppercase tracking-wider border-r border-gray-200 flex items-center">
                Export
              </span>
              <button 
                onClick={() => handleExport('csv')}
                className="px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-100 hover:text-indigo-600 transition-colors border-r border-gray-200"
              >
                CSV
              </button>
              <button 
                onClick={() => handleExport('excel')}
                className="px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-100 hover:text-indigo-600 transition-colors border-r border-gray-200"
              >
                Excel
              </button>
              <button 
                onClick={() => handleExport('pdf')}
                className="px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-100 hover:text-indigo-600 transition-colors"
              >
                PDF
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mb-8 overflow-hidden rounded-2xl bg-white shadow-sm border border-gray-100">
        <nav className="flex overflow-x-auto divide-x divide-gray-100" aria-label="Tabs">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`
                flex-1 whitespace-nowrap py-4 px-6 text-sm font-bold transition-all duration-200 uppercase tracking-wider
                ${activeTab === tab 
                  ? 'bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600' 
                  : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50 border-b-2 border-transparent'}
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
