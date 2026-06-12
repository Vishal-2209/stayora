import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';

const PGList = () => {
  const queryClient = useQueryClient();
  const { data: pgs, isLoading } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/pgs/${id}/`),
    onSuccess: () => queryClient.invalidateQueries(['pgs'])
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">PG Management</h2>
        <Link to="/pgs/new" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Add New PG</Link>
      </div>
      <div className="bg-white shadow rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Address</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Capacity</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {pgs?.map(pg => (
              <tr key={pg.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{pg.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{pg.address}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{pg.capacity}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <Link to={`/pgs/${pg.id}/rooms`} className="text-indigo-600 hover:text-indigo-900 mr-4">Rooms</Link>
                  <Link to={`/pgs/${pg.id}/edit`} className="text-blue-600 hover:text-blue-900 mr-4">Edit</Link>
                  <button onClick={() => { if(window.confirm('Are you sure?')) deleteMutation.mutate(pg.id); }} className="text-red-600 hover:text-red-900">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default PGList;
