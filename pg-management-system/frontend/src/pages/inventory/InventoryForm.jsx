import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useEffect } from 'react';
import api from '../../services/api';

const InventoryForm = () => {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm({
    defaultValues: { current_stock: 0, minimum_stock: 0 }
  });

  const { data: item } = useQuery({
    queryKey: ['inventory', id],
    queryFn: () => api.get(`/inventory/items/${id}/`).then(res => res.data),
    enabled: isEdit
  });

  useEffect(() => {
    if (item) reset(item);
  }, [item, reset]);

  const mutation = useMutation({
    mutationFn: (data) => isEdit ? api.put(`/inventory/items/${id}/`, data) : api.post('/inventory/items/', data),
    onSuccess: () => {
      queryClient.invalidateQueries(['inventory']);
      navigate('/inventory');
    }
  });

  const onSubmit = (data) => mutation.mutate(data);

  return (
    <div className="max-w-xl mx-auto bg-white p-8 shadow rounded-lg">
      <h2 className="text-2xl font-bold mb-6">{isEdit ? 'Edit Inventory Item' : 'Add Inventory Item'}</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700">Item Name (e.g. Rice, Dal)</label>
          <input {...register('name')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Unit (e.g. kg, liters, units)</label>
          <input {...register('unit')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Current Stock</label>
          <input type="number" step="0.01" {...register('current_stock')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Minimum Stock</label>
          <input type="number" step="0.01" {...register('minimum_stock')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
        </div>
        <div className="flex justify-end space-x-4">
          <button type="button" onClick={() => navigate('/inventory')} className="px-4 py-2 border rounded-md text-gray-700 hover:bg-gray-50">Cancel</button>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Save</button>
        </div>
      </form>
    </div>
  );
};
export default InventoryForm;
