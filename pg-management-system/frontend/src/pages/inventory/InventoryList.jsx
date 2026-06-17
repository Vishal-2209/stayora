import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';

const InventoryList = () => {
  const queryClient = useQueryClient();
  const { data: items, isLoading } = useQuery({
    queryKey: ['inventory'],
    queryFn: () => api.get('/inventory/items/').then(res => res.data)
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/inventory/items/${id}/`),
    onSuccess: () => queryClient.invalidateQueries(['inventory'])
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Inventory Management</h2>
        <div className="space-x-4">
          <Link to="/inventory/dashboard" className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">Dashboard</Link>
          <Link to="/inventory/rules" className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700">Consumption Rules</Link>
          <Link to="/inventory/new" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Add Item</Link>
        </div>
      </div>
      <div className="bg-white shadow rounded-lg overflow-hidden">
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
            {items?.map(item => (
              <tr key={item.id} className={item.current_stock < item.minimum_stock ? 'bg-red-50' : ''}>
                <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900">{item.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-gray-900 font-bold">{item.current_stock}</td>
                <td className="px-6 py-4 whitespace-nowrap text-gray-500">{item.unit}</td>
                <td className="px-6 py-4 whitespace-nowrap text-gray-500">{item.minimum_stock}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <Link to={`/inventory/${item.id}/edit`} className="text-blue-600 hover:text-blue-900 mr-4">Edit</Link>
                  <button onClick={() => { if(window.confirm('Are you sure?')) deleteMutation.mutate(item.id); }} className="text-red-600 hover:text-red-900">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default InventoryList;
