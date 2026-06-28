import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal';
import api from '../../services/api';

const ConsumptionRules = () => {
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm();

  const { data: rules } = useQuery({
    queryKey: ['consumptionRules'],
    queryFn: () => api.get('/inventory/rules/').then(res => res.data)
  });

  const { data: meals } = useQuery({
    queryKey: ['meals'],
    queryFn: () => api.get('/meals/').then(res => res.data)
  });

  const { data: items } = useQuery({
    queryKey: ['inventory'],
    queryFn: () => api.get('/inventory/items/').then(res => res.data)
  });

  const addMutation = useMutation({
    mutationFn: (data) => api.post('/inventory/rules/', data),
    onSuccess: () => {
      queryClient.invalidateQueries(['consumptionRules']);
      reset();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/inventory/rules/${id}/`),
    onSuccess: () => queryClient.invalidateQueries(['consumptionRules'])
  });

  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });

  const handleDeleteOne = (id) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Rule',
      message: 'Are you sure you want to delete this rule?',
      action: () => {
        deleteMutation.mutate(id, {
          onSuccess: () => toast.success('Rule deleted successfully.'),
          onError: () => toast.error('Failed to delete rule.')
        });
      }
    });
  };

  const onSubmit = (data) => addMutation.mutate(data, {
    onSuccess: () => toast.success('Rule added successfully.'),
    onError: () => toast.error('Failed to add rule.')
  });

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-2xl font-bold mb-4">Set Consumption Rule</h2>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-xl flex flex-col">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Meal</label>
              <select {...register('meal')} required className="block w-full px-3 py-2 border rounded-md">
                <option value="">Select Meal</option>
                {meals?.map(m => <option key={m.id} value={m.id}>{m.name} ({m.time_slot})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Ingredient</label>
              <select {...register('inventory_item')} required className="block w-full px-3 py-2 border rounded-md">
                <option value="">Select Ingredient</option>
                {items?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </div>
            <div className="col-span-1 md:col-span-2">
              <label className="block text-sm font-medium mb-1">Quantity per person</label>
              <div className="flex gap-2 items-center">
                <input type="number" step="0.001" {...register('quantity_per_person')} required className="block w-full px-3 py-2 border rounded-md" placeholder="e.g. 0.1" />
                <span className="text-gray-500 whitespace-nowrap">units</span>
              </div>
            </div>
          </div>
          <div className="self-end mt-2">
             <button type="submit" disabled={addMutation.isPending} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:bg-indigo-400">
               {addMutation.isPending ? 'Adding...' : 'Add Rule'}
             </button>
          </div>
        </form>
      </div>

      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-bold mb-4">Existing Rules</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Meal</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Ingredient</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Qty / Person</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {rules?.map(rule => (
                <tr key={rule.id}>
                  <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900">{rule.meal_name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">{rule.item_name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">{rule.quantity_per_person} {rule.unit}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onClick={() => handleDeleteOne(rule.id)} className="text-red-600 hover:text-red-900">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <ConfirmModal 
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={() => {
          if (confirmModal.action) confirmModal.action();
          setConfirmModal({ ...confirmModal, isOpen: false });
        }}
        onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })}
      />
    </div>
  );
};

export default ConsumptionRules;
