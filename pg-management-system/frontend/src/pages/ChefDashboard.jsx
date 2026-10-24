import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import usePlan from '../hooks/usePlan';

const ChefDashboard = () => {
  const [selectedPg, setSelectedPg] = useState('');
  const [selectedMeal, setSelectedMeal] = useState('');
  const { hasStandard } = usePlan();

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const { data: meals } = useQuery({
    queryKey: ['meals', selectedPg],
    queryFn: () => api.get(`/meals/?pg=${selectedPg}`).then(res => res.data),
    enabled: !!selectedPg && hasStandard
  });

  const { data: requirements, isLoading, error } = useQuery({
    queryKey: ['food_requirements', selectedPg, selectedMeal],
    queryFn: () => api.get(`/inventory/requirements/?pg_id=${selectedPg}&meal_id=${selectedMeal}`).then(res => res.data),
    enabled: !!selectedPg && !!selectedMeal && hasStandard
  });

  // The plan is known before any request goes out, so say so from the first
  // frame instead of firing a query that can only answer 402. A refusal that
  // does arrive (a property that is still Basic) is the same answer, not a
  // second problem: showing "make sure consumption rules are set up" on top
  // of it would tell the user their configuration is broken when it is fine.
  const gated = !hasStandard || error?.response?.status === 402;
  const failed = error && error?.response?.status !== 402;

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-bold text-gray-900">Chef Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">Food requirements calculator</p>
      </div>

      <div className="bg-white p-6 shadow rounded-lg mb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Select Property</label>
            <select 
              value={selectedPg} 
              onChange={(e) => { setSelectedPg(e.target.value); setSelectedMeal(''); }} 
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">-- Choose Property --</option>
              {pgs?.map(pg => (
                <option key={pg.id} value={pg.id}>{pg.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Select Upcoming Meal</label>
            <select 
              value={selectedMeal} 
              onChange={(e) => setSelectedMeal(e.target.value)} 
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
              disabled={!selectedPg || !hasStandard}
            >
              <option value="">-- Choose Meal --</option>
              {meals?.map(meal => (
                <option key={meal.id} value={meal.id}>{meal.name} ({meal.time_slot})</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {isLoading && <div className="text-gray-500">Calculating requirements...</div>}

      {gated && (
        <p className="text-[13.5px] text-gray-500">
          Ingredient requirements are part of the Standard plan.
        </p>
      )}

      {failed && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Could not calculate requirements. Check your consumption rules, then try again.
        </div>
      )}

      {requirements && (
        <div>
          <div className="bg-brand-50 border border-brand-100 rounded-lg p-6 mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-brand-900">Predicted Headcount</h3>
              <p className="text-brand-700 text-sm">Based on today's breakfast attendance trend</p>
            </div>
            <div className="text-4xl font-bold text-brand-600">
              {requirements.predicted_headcount}
            </div>
          </div>

          <div className="bg-white shadow rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b">
              <h3 className="text-lg font-semibold text-gray-800">Ingredient Requirements</h3>
            </div>
            {requirements.requirements?.length === 0 ? (
              <div className="p-6 text-gray-500 text-center">No consumption rules defined for this meal.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Ingredient</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Per Person</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Total Required</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Current Stock</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Action Needed</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {requirements.requirements.map(req => (
                    <tr key={req.item_id} className={req.to_buy > 0 ? 'bg-red-50' : ''}>
                      <td className="px-6 py-4 font-medium text-gray-900">{req.item_name}</td>
                      <td className="px-6 py-4 text-gray-500">{req.quantity_per_person} {req.unit}</td>
                      <td className="px-6 py-4 font-bold text-brand-600">{req.total_required} {req.unit}</td>
                      <td className="px-6 py-4 text-gray-500">{req.current_stock} {req.unit}</td>
                      <td className="px-6 py-4">
                        {req.to_buy > 0 ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                            Buy {req.to_buy} {req.unit}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Sufficient
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ChefDashboard;
