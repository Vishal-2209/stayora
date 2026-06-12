import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import api from '../services/api';

const MealsPage = () => {
  const queryClient = useQueryClient();
  const [selectedPg, setSelectedPg] = useState('');
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const { data: meals, isLoading } = useQuery({
    queryKey: ['meals', selectedPg],
    queryFn: () => api.get(`/meals/?pg=${selectedPg}`).then(res => res.data),
    enabled: !!selectedPg
  });

  const addMealMutation = useMutation({
    mutationFn: (newMeal) => api.post('/meals/', newMeal),
    onSuccess: () => {
      queryClient.invalidateQueries(['meals', selectedPg]);
      reset();
    }
  });

  const deleteMealMutation = useMutation({
    mutationFn: (id) => api.delete(`/meals/${id}/`),
    onSuccess: () => queryClient.invalidateQueries(['meals', selectedPg])
  });

  const onSubmit = (data) => {
    addMealMutation.mutate({ ...data, pg: selectedPg });
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Meal Management</h2>
      </div>

      <div className="mb-6">
        <label className="block text-sm font-medium mb-1 text-gray-700">Filter by PG</label>
        <select 
          value={selectedPg} 
          onChange={(e) => setSelectedPg(e.target.value)} 
          className="w-full max-w-md px-4 py-2 border rounded-md"
        >
          <option value="">-- Select PG --</option>
          {pgs?.map(pg => (
            <option key={pg.id} value={pg.id}>{pg.name}</option>
          ))}
        </select>
      </div>

      {selectedPg ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Add Meal Form */}
          <div className="bg-white p-6 shadow rounded-lg h-fit">
            <h3 className="text-lg font-semibold mb-4">Add New Meal</h3>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium">Meal Name</label>
                <input 
                  {...register('name', { required: true })} 
                  placeholder="e.g. Regular Breakfast" 
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
                />
              </div>
              <div>
                <label className="block text-sm font-medium">Time Slot</label>
                <select 
                  {...register('time_slot', { required: true })} 
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
                >
                  <option value="">Select Time Slot</option>
                  <option value="BREAKFAST">Breakfast</option>
                  <option value="LUNCH">Lunch</option>
                  <option value="DINNER">Dinner</option>
                  <option value="SNACKS">Snacks</option>
                </select>
              </div>
              <button 
                type="submit" 
                className="w-full bg-indigo-600 text-white py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50"
                disabled={addMealMutation.isPending}
              >
                {addMealMutation.isPending ? 'Adding...' : 'Add Meal'}
              </button>
            </form>
          </div>

          {/* Meals List */}
          <div className="md:col-span-2">
            <div className="bg-white shadow rounded-lg overflow-hidden">
              {isLoading ? (
                <div className="p-6 text-gray-500">Loading meals...</div>
              ) : meals?.length === 0 ? (
                <div className="p-6 text-gray-500 text-center">No meals defined for this PG yet.</div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Meal Name</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time Slot</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {meals?.map((meal) => (
                      <tr key={meal.id}>
                        <td className="px-6 py-4 font-medium text-gray-900">{meal.name}</td>
                        <td className="px-6 py-4 text-gray-500">
                          <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                            {meal.time_slot}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button 
                            onClick={() => { if(window.confirm('Delete this meal?')) deleteMealMutation.mutate(meal.id); }} 
                            className="text-red-600 hover:text-red-900"
                            disabled={deleteMealMutation.isPending}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-blue-50 p-6 rounded-lg text-blue-700">
          Please select a PG from the dropdown above to view and manage its meals.
        </div>
      )}
    </div>
  );
};

export default MealsPage;
