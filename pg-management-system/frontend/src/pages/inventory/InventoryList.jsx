import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal';
import InventoryForm from './InventoryForm';

const InventoryList = () => {
  const queryClient = useQueryClient();
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);

  const { data: items, isLoading } = useQuery({
    queryKey: ['inventory'],
    queryFn: () => api.get('/inventory/items/').then(res => res.data)
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/inventory/items/${id}/`),
    onSuccess: () => queryClient.invalidateQueries(['inventory'])
  });

  const handleDeleteOne = (id) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Inventory Item',
      message: 'Are you sure you want to delete this inventory item? This action cannot be undone.',
      action: () => {
        deleteMutation.mutate(id, {
          onSuccess: () => toast.success('Item deleted successfully.'),
          onError: () => toast.error('Failed to delete item.')
        });
      }
    });
  };

  const handleCreate = () => {
    setEditingItemId(null);
    setIsFormOpen(true);
  };

  const handleEdit = (id) => {
    setEditingItemId(id);
    setIsFormOpen(true);
  };

  if (isLoading) return <div className="flex justify-center p-8"><span className="text-gray-500 font-medium">Loading inventory...</span></div>;

  return (
    <div>
      <div className="flex flex-col md:flex-row justify-between md:items-center mb-6 gap-4">
        <h2 className="text-2xl font-bold text-gray-800">Inventory Management</h2>
        <div className="flex flex-wrap gap-2">
          <Link to="/inventory/dashboard" className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 whitespace-nowrap text-sm font-medium transition">Dashboard</Link>
          <Link to="/inventory/rules" className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 whitespace-nowrap text-sm font-medium transition">Consumption Rules</Link>
          <button onClick={handleCreate} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 whitespace-nowrap text-sm font-medium transition">+ Add Item</button>
        </div>
      </div>
      <div className="bg-white shadow rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Current Stock</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Unit</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Min Stock</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {items?.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-400">No inventory items found.</td></tr>
            ) : items?.map(item => (
              <tr key={item.id} className={item.current_stock < item.minimum_stock ? 'bg-red-50' : 'hover:bg-gray-50 transition'}>
                <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900">{item.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-gray-900 font-bold">{item.current_stock}</td>
                <td className="px-6 py-4 whitespace-nowrap text-gray-500">{item.unit}</td>
                <td className="px-6 py-4 whitespace-nowrap text-gray-500">{item.minimum_stock}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                  <button onClick={() => handleEdit(item.id)} className="px-3 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 hover:text-indigo-900 rounded-md text-xs font-semibold transition-colors">Edit</button>
                  <button onClick={() => handleDeleteOne(item.id)} className="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-900 rounded-md text-xs font-semibold transition-colors">Delete</button>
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
      <InventoryForm isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} itemId={editingItemId} />
    </div>
  );
};
export default InventoryList;
