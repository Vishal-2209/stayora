import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import toast from 'react-hot-toast';
import api from '../services/api';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
const TABS = ['Overview', 'Attendance', 'Meals', 'Inventory', 'Residents', 'Billing'];

const cardClass = 'bg-white border border-gray-200 rounded-lg';

const StatBox = ({ label, value, sub }) => (
  <div className={`${cardClass} p-4 flex flex-col justify-between min-h-[88px]`}>
    <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">{label}</p>
    <div>
      <p className="text-2xl font-bold text-gray-900 leading-tight">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  </div>
);

const LoadingSpinner = () => (
  <div className="flex justify-center items-center py-16">
    <svg className="animate-spin h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  </div>
);

const Empty = ({ text = 'No data yet' }) => (
  <div className="flex flex-col items-center justify-center py-16 text-gray-400">
    <svg className="w-8 h-8 mb-2 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
    </svg>
    <p className="text-sm">{text}</p>
  </div>
);

const chartTooltipStyle = {
  contentStyle: {
    fontSize: 12,
    borderRadius: 6,
    border: '1px solid #e5e7eb',
    boxShadow: 'none',
    padding: '8px 12px',
  },
  itemStyle: { fontWeight: 600, fontSize: 12 },
};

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

  const handleExport = async (format) => {
    try {
      const response = await api.get('analytics/export/', {
        params: { type: activeTab.toLowerCase(), file_format: format, pg_id: selectedPg },
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      const extension = format === 'excel' ? 'xlsx' : format;
      link.setAttribute('download', `${activeTab.toLowerCase()}_report_${new Date().toISOString().split('T')[0]}.${extension}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(`${format.toUpperCase()} exported`);
    } catch {
      toast.error('Export failed');
    }
  };

  const renderOverviewTab = () => {
    if (loadingOverview) return <LoadingSpinner />;
    if (!overviewStats) return <Empty />;

    const trend = overviewStats.weekly_trend || [];
    const mealDist = overviewStats.meal_distribution || [];
    const totalMeals = mealDist.reduce((s, m) => s + (m.value || 0), 0);

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatBox label="Residents" value={overviewStats.total_residents || 0} sub="active" />
          <StatBox label="Occupancy" value={`${overviewStats.occupancy_rate || 0}%`} sub="of capacity" />
          <StatBox label="Low Stock" value={overviewStats.low_stock_count || 0} sub="items below min" />
          <StatBox label="Today's Meals" value={totalMeals} sub="breakfast + lunch + dinner" />
        </div>

        <div className={`${cardClass} p-4`}>
          <p className="text-xs font-semibold text-gray-700 mb-3">Meal Activity (7 days)</p>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} width={30} />
                <Tooltip {...chartTooltipStyle} />
                <Area type="monotone" dataKey="attendances" stroke="#6366f1" strokeWidth={2} fill="#eef2ff" name="Meals" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${cardClass} p-4`}>
          <p className="text-xs font-semibold text-gray-700 mb-3">Today's Meal Split</p>
          <div className="flex items-center gap-6">
            <div className="w-[140px] h-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={mealDist} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={2} dataKey="value">
                    {mealDist.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                  </Pie>
                  <Tooltip {...chartTooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-col gap-2 text-sm">
              {mealDist.map((m, i) => (
                <div key={m.name} className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLORS[i] }} />
                  <span className="text-gray-600 w-20">{m.name}</span>
                  <span className="font-semibold text-gray-900">{m.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderAttendanceTab = () => {
    if (loadingAttendance) return <LoadingSpinner />;
    const trend = attendanceStats?.weekly_trend;
    if (!trend?.length) return <Empty text="No attendance data" />;

    const totalEntry = trend.reduce((s, d) => s + (d.entry || 0), 0);
    const totalExit = trend.reduce((s, d) => s + (d.exit || 0), 0);

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <StatBox label="Total Entries" value={totalEntry} sub="7 days" />
          <StatBox label="Total Exits" value={totalExit} sub="7 days" />
          <StatBox label="Net" value={totalEntry - totalExit} sub="entries - exits" />
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-xs font-semibold text-gray-700 mb-3">Entry vs Exit (7 days)</p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} width={30} />
                <Tooltip {...chartTooltipStyle} />
                <Area type="monotone" dataKey="entry" stroke="#6366f1" strokeWidth={2} fill="#eef2ff" name="Entry" />
                <Area type="monotone" dataKey="exit" stroke="#10b981" strokeWidth={2} fill="#ecfdf5" name="Exit" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  const renderMealsTab = () => {
    if (loadingMeals) return <LoadingSpinner />;
    const trend = mealStats?.weekly_trend;
    if (!trend?.length) return <Empty text="No meal data" />;

    const totals = trend.reduce((acc, d) => ({
      breakfast: acc.breakfast + (d.breakfast || 0),
      lunch: acc.lunch + (d.lunch || 0),
      dinner: acc.dinner + (d.dinner || 0),
    }), { breakfast: 0, lunch: 0, dinner: 0 });

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <StatBox label="Breakfast" value={totals.breakfast} sub="7 days" />
          <StatBox label="Lunch" value={totals.lunch} sub="7 days" />
          <StatBox label="Dinner" value={totals.dinner} sub="7 days" />
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-xs font-semibold text-gray-700 mb-3">Daily Meal Consumption</p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} width={30} />
                <Tooltip {...chartTooltipStyle} cursor={{ fill: '#f9fafb' }} />
                <Bar dataKey="breakfast" stackId="a" fill="#6366f1" name="Breakfast" />
                <Bar dataKey="lunch" stackId="a" fill="#10b981" name="Lunch" />
                <Bar dataKey="dinner" stackId="a" fill="#f59e0b" name="Dinner" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  const renderInventoryTab = () => {
    if (loadingInventory) return <LoadingSpinner />;
    if (!inventoryStats) return <Empty text="No inventory data" />;

    const health = inventoryStats.health_score || 0;
    const pieData = [
      { name: 'Healthy', value: inventoryStats.healthy_items || 0 },
      { name: 'Critical', value: inventoryStats.critical_items || 0 },
    ];

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatBox label="Total Items" value={inventoryStats.total_items || 0} />
          <StatBox label="Healthy" value={inventoryStats.healthy_items || 0} sub={`${health}% health`} />
          <StatBox label="Critical" value={inventoryStats.critical_items || 0} sub="below minimum" />
          <div className={`${cardClass} p-4 flex flex-col justify-between min-h-[88px]`}>
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Health Score</p>
            <div className="flex items-baseline gap-1">
              <span className={`text-2xl font-bold ${health >= 70 ? 'text-emerald-600' : health >= 40 ? 'text-amber-600' : 'text-red-600'}`}>
                {health}%
              </span>
            </div>
          </div>
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-xs font-semibold text-gray-700 mb-3">Stock Distribution</p>
          <div className="flex items-center gap-6">
            <div className="w-[140px] h-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={2} dataKey="value">
                    <Cell fill="#10b981" />
                    <Cell fill="#ef4444" />
                  </Pie>
                  <Tooltip {...chartTooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-col gap-2 text-sm">
              {pieData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: i === 0 ? '#10b981' : '#ef4444' }} />
                  <span className="text-gray-600 w-16">{d.name}</span>
                  <span className="font-semibold text-gray-900">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderResidentsTab = () => {
    if (loadingResidents) return <LoadingSpinner />;
    if (!residentStats) return <Empty text="No resident data" />;

    const data = [
      { name: 'Active', value: residentStats.active_residents || 0 },
      { name: 'Inactive', value: residentStats.inactive_residents || 0 },
    ];

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <StatBox label="Total" value={residentStats.total_residents || 0} />
          <StatBox label="Active" value={residentStats.active_residents || 0} />
          <StatBox label="Inactive" value={residentStats.inactive_residents || 0} />
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-xs font-semibold text-gray-700 mb-3">Status Split</p>
          <div className="flex items-center gap-6">
            <div className="w-[140px] h-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={2} dataKey="value">
                    <Cell fill="#6366f1" />
                    <Cell fill="#d1d5db" />
                  </Pie>
                  <Tooltip {...chartTooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-col gap-2 text-sm">
              {data.map((d, i) => (
                <div key={d.name} className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: i === 0 ? '#6366f1' : '#d1d5db' }} />
                  <span className="text-gray-600 w-16">{d.name}</span>
                  <span className="font-semibold text-gray-900">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderBillingTab = () => {
    if (loadingBilling) return <LoadingSpinner />;
    if (!billingStats) return <Empty text="No billing data" />;

    const planDist = billingStats.plan_distribution || [];

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className={`${cardClass} p-4 flex flex-col justify-between min-h-[88px] col-span-2 sm:col-span-1`}>
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">MRR</p>
            <p className="text-2xl font-bold text-gray-900">₹{(billingStats.mrr || 0).toLocaleString()}</p>
          </div>
          <StatBox label="Active Subs" value={billingStats.active_subscriptions || 0} />
          <StatBox label="Cancelled" value={billingStats.cancelled_subscriptions || 0} />
          <StatBox label="Plans Sold" value={planDist.reduce((s, p) => s + (p.value || 0), 0)} sub="all active" />
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-xs font-semibold text-gray-700 mb-3">Plan Distribution</p>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={planDist} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f3f4f6" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 12, fill: '#4b5563', fontWeight: 500 }} axisLine={false} tickLine={false} width={80} />
                <Tooltip {...chartTooltipStyle} cursor={{ fill: '#f9fafb' }} />
                <Bar dataKey="value" barSize={20} radius={[0, 4, 4, 0]}>
                  {planDist.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto pb-8">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-4 gap-3">
        <h1 className="text-xl font-bold text-gray-900">Analytics</h1>
        <div className="flex items-center gap-2">
          <select
            value={selectedPg}
            onChange={(e) => setSelectedPg(e.target.value)}
            className="text-sm border border-gray-300 rounded-md px-3 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-gray-900 focus:border-gray-900"
          >
            <option value="">All PGs</option>
            {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
          </select>
          {activeTab !== 'Overview' && (
            <div className="flex border border-gray-300 rounded-md overflow-hidden">
              {['csv', 'excel', 'pdf'].map((fmt) => (
                <button key={fmt} onClick={() => handleExport(fmt)} className="px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 transition border-r border-gray-300 last:border-r-0">{fmt.toUpperCase()}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex border-b border-gray-200 mb-4 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-2 text-xs font-semibold whitespace-nowrap border-b-2 transition ${activeTab === tab ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="min-h-[300px]">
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
