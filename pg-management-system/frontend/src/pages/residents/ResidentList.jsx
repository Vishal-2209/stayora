import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useState } from 'react';

const ResidentList = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: residents, isLoading } = useQuery({
    queryKey: ['residents', search],
    queryFn: () => api.get(`/residents/?search=${search}`).then(res => res.data)
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/residents/${id}/`),
    onSuccess: () => queryClient.invalidateQueries(['residents'])
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Resident Management</h2>
        <Link to="/residents/new" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Add Resident</Link>
      </div>
      <div className="mb-4">
        <input 
          type="text" 
          placeholder="Search residents..." 
          className="px-4 py-2 border rounded-md w-full max-w-md"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="bg-white shadow rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Room</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {residents?.map(resident => (
              <tr key={resident.id}>
                <td className="px-6 py-4">{resident.name}</td>
                <td className="px-6 py-4">{resident.phone}</td>
                <td className="px-6 py-4">{resident.room_details?.pg?.name} - Room {resident.room_details?.room_number}</td>
                <td className="px-6 py-4">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${resident.status === 'ACTIVE' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                    {resident.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <Link to={`/residents/${resident.id}/edit`} className="text-blue-600 hover:text-blue-900 mr-4">Edit</Link>
                  <button onClick={() => { if(window.confirm('Are you sure?')) deleteMutation.mutate(resident.id); }} className="text-red-600 hover:text-red-900">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default ResidentList;
