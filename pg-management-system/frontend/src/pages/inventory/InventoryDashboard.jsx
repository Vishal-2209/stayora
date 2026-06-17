import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import useAuthStore from '../../store/useAuthStore';

const InventoryDashboard = () => {
  const user = useAuthStore((state) => state.user);
  const isOwner = user?.role === 'OWNER';
  const [selectedPg, setSelectedPg] = useState('');

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  useEffect(() => {
    if (pgs && pgs.length > 0 && !selectedPg) {
      setSelectedPg(pgs[0].id.toString());
    }
  }, [pgs, selectedPg]);

  const { data, isLoading: dashboardLoading } = useQuery({
    queryKey: ['inventory-dashboard', selectedPg],
    queryFn: () => api.get(`/inventory/dashboard/?pg_id=${selectedPg}`).then(res => res.data),
    enabled: !!selectedPg
  });

  const { data: suggestions, isLoading: suggestionsLoading } = useQuery({
    queryKey: ['purchase-suggestions', selectedPg],
    queryFn: () => api.get(`/inventory/purchase-suggestions/?pg_id=${selectedPg}`).then(res => res.data),
    enabled: !!selectedPg
  });

  const isLoading = dashboardLoading || suggestionsLoading;

  const getRequiredStock = (itemName) => {
    if (!data?.required_stock) return 0;
    const key = Object.keys(data.required_stock).find(
      (k) => k.toLowerCase() === itemName.toLowerCase()
    );
    return key ? data.required_stock[key] : 0;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Inventory Dashboard</h2>
          <p className="text-gray-500 mt-1">Real-time stock monitoring, consumption rules, and shortage predictions.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/inventory"
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 font-semibold text-sm shadow-sm transition"
          >
            Manage Items
          </Link>
          <Link
            to="/inventory/rules"
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 font-semibold text-sm shadow-sm transition"
          >
            Consumption Rules
          </Link>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 max-w-md">
        <label className="block text-sm font-semibold text-gray-700 mb-2">Select PG Accommodation</label>
        <select
          value={selectedPg}
          onChange={(e) => setSelectedPg(e.target.value)}
          className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
        >
          <option value="" disabled>-- Select PG --</option>
          {pgs?.map(pg => (
            <option key={pg.id} value={pg.id}>{pg.name}</option>
          ))}
        </select>
      </div>

      {selectedPg ? (
        isLoading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* KPI Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">Active Residents</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{data?.resident_count || 0}</p>
                </div>
                <div className="bg-indigo-50 p-3 rounded-lg text-indigo-600">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">Low Stock Items</p>
                  <p className="text-3xl font-bold text-red-600 mt-1">{data?.low_stock_alerts?.length || 0}</p>
                </div>
                <div className="bg-red-50 p-3 rounded-lg text-red-600">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">Total Tracked Items</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{data?.current_stock?.length || 0}</p>
                </div>
                <div className="bg-emerald-50 p-3 rounded-lg text-emerald-600">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Low Stock Warning Alert Banner */}
            {data?.low_stock_alerts && data.low_stock_alerts.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center text-red-800 font-bold">
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span>Reorder Recommendations (Stock Below Threshold)</span>
                </div>
                <ul className="list-disc list-inside text-sm text-red-700 space-y-1 pl-1">
                  {data.low_stock_alerts.map((item) => (
                    <li key={item.id}>
                      <strong>{item.name}</strong> is critically low: {item.current_stock} {item.unit} (minimum required is {item.minimum_stock} {item.unit}).
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Smart Purchase Suggestions (AI/Menu-based predictions) */}
            {suggestions && suggestions.length > 0 && (
              <div className="bg-gradient-to-r from-violet-50 to-indigo-50 border border-indigo-100 rounded-xl p-6 shadow-sm space-y-4 hover:shadow-md transition-shadow duration-300">
                <div className="flex items-center justify-between">
                  <div className="flex items-center text-indigo-950 font-extrabold text-lg">
                    <svg className="w-6 h-6 mr-2.5 text-indigo-600 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                    <span>Smart Purchase Suggestions (Weekly Menu Forecast)</span>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-100 text-indigo-800 rounded-full uppercase tracking-wider">
                    Menu Predicted
                  </span>
                </div>
                <p className="text-sm text-indigo-700">
                  Based on the weekly menu schedule and current active resident counts, the following ingredient shortages are predicted:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {suggestions.map((sug) => (
                    <div 
                      key={sug.id} 
                      className="bg-white/80 backdrop-blur-sm p-4 rounded-lg border border-indigo-50 flex items-center justify-between hover:scale-[1.01] transition-transform duration-200"
                    >
                      <div>
                        <h4 className="font-bold text-gray-800 text-base">{sug.item_name}</h4>
                        <p className="text-xs text-gray-500 mt-0.5">Required: {sug.required_quantity} {sug.unit}</p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-3 py-1 bg-amber-50 text-amber-700 border border-amber-100 rounded-md font-extrabold text-sm">
                          Buy +{sug.shortage_quantity} {sug.unit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Details Table */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                <h3 className="text-lg font-bold text-gray-900">Inventory Stock Status</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50 text-gray-500 font-semibold uppercase tracking-wider text-xs text-left">
                    <tr>
                      <th className="px-6 py-4">Item Name</th>
                      <th className="px-6 py-4">Current Stock</th>
                      <th className="px-6 py-4">Min Stock (Limit)</th>
                      <th className="px-6 py-4">Weekly Required</th>
                      <th className="px-6 py-4">Status / Shortage</th>
                      <th className="px-6 py-4">Unit</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200 text-gray-700 font-medium">
                    {data?.current_stock?.map((item) => {
                      const required = getRequiredStock(item.name);
                      const surplus = item.current_stock - required;
                      const hasShortage = surplus < 0;

                      return (
                        <tr key={item.id} className={item.is_low ? 'bg-red-50/30' : ''}>
                          <td className="px-6 py-4 font-bold text-gray-900">{item.name}</td>
                          <td className={`px-6 py-4 font-bold ${item.is_low ? 'text-red-600' : 'text-gray-900'}`}>
                            {item.current_stock}
                          </td>
                          <td className="px-6 py-4 text-gray-500">{item.minimum_stock}</td>
                          <td className="px-6 py-4 text-indigo-600 font-bold">{required || '-'}</td>
                          <td className="px-6 py-4">
                            {required > 0 ? (
                              hasShortage ? (
                                <span className="text-red-600 bg-red-50 border border-red-100 rounded px-2.5 py-1 text-xs flex items-center w-fit">
                                  <svg className="w-4 h-4 mr-1 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                  </svg>
                                  Shortage of {Math.abs(surplus).toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-emerald-700 bg-emerald-50 border border-emerald-100 rounded px-2.5 py-1 text-xs w-fit inline-block">
                                  Surplus of {surplus.toFixed(2)}
                                </span>
                              )
                            ) : (
                              <span className="text-gray-400 text-xs italic">No menu rules</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-gray-500">{item.unit}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-800 text-sm">
          Please select a PG from the selector above to load inventory.
        </div>
      )}
    </div>
  );
};

export default InventoryDashboard;
