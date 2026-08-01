import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import Modal from '../../components/Modal';

const inputClass = "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition";

const InventoryForm = ({ isOpen, onClose, itemId }) => {
  const isEdit = !!itemId;
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm({
    defaultValues: { current_stock: 0, minimum_stock: 0 }
  });

  const { data: item, isLoading } = useQuery({
    queryKey: ['inventory', itemId],
    queryFn: () => api.get(`/inventory/items/${itemId}/`).then(res => res.data),
    enabled: isEdit && isOpen
  });

  useEffect(() => {
    if (!isOpen) {
      reset({ name: '', unit: '', current_stock: 0, minimum_stock: 0 });
      return;
    }
    if (isEdit && item) {
      setTimeout(() => reset(item), 0);
    }
  }, [item, reset, isOpen, isEdit]);

  const mutation = useMutation({
    mutationFn: (data) => isEdit ? api.put(`/inventory/items/${itemId}/`, data) : api.post('/inventory/items/', data),
    onSuccess: () => {
      toast.success(isEdit ? 'Inventory item updated.' : 'Inventory item added.');
      queryClient.invalidateQueries(['inventory']);
      onClose();
    },
    onError: (err) => {
      console.error(err);
      toast.error('Error saving inventory item: ' + JSON.stringify(err.response?.data || err.message));
    }
  });

  const onSubmit = (data) => mutation.mutate(data);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Inventory Item' : 'Add Inventory Item'}
      subtitle={isEdit ? 'Update stock levels and details.' : 'Add a new item to track in inventory.'}
    >
      {isEdit && isLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Item Name</label>
            <input {...register('name')} required className={inputClass} placeholder="e.g. Rice, Dal" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Unit</label>
            <input {...register('unit')} required className={inputClass} placeholder="e.g. kg, liters, units" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Current Stock</label>
              <input type="number" step="0.01" {...register('current_stock')} required className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Minimum Stock</label>
              <input type="number" step="0.01" {...register('minimum_stock')} required className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-5 border-t border-gray-100">
            <button type="button" onClick={onClose} className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition" disabled={mutation.isPending}>Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition">
              {mutation.isPending ? 'Saving...' : isEdit ? 'Update Item' : 'Add Item'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default InventoryForm;
