import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api from '../../services/api';

const PGRooms = () => {
  const { pgId } = useParams();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm();

  const { data: rooms, isLoading } = useQuery({
    queryKey: ['rooms', pgId],
    queryFn: () => api.get(`/rooms/?pg=${pgId}`).then(res => res.data)
  });

  const addMutation = useMutation({
    mutationFn: (data) => api.post('/rooms/', { ...data, pg: pgId }),
    onSuccess: () => {
      queryClient.invalidateQueries(['rooms', pgId]);
      reset();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/rooms/${id}/`),
    onSuccess: () => queryClient.invalidateQueries(['rooms', pgId])
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Manage Rooms for PG {pgId}</h2>
      
      <form onSubmit={handleSubmit(addMutation.mutate)} className="bg-white p-4 shadow rounded-lg mb-8 flex flex-col md:flex-row gap-4 md:items-end">
        <div className="flex-1">
          <label className="block text-sm font-medium text-gray-700">Room Number</label>
          <input {...register('room_number')} required className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2" />
        </div>
        <div className="flex-1">
          <label className="block text-sm font-medium text-gray-700">Floor</label>
          <input type="number" {...register('floor')} required className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2" />
        </div>
        <div className="flex-1">
          <label className="block text-sm font-medium text-gray-700">Capacity</label>
          <input type="number" {...register('capacity')} required className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2" />
        </div>
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Add Room</button>
      </form>

      <div className="bg-white shadow rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Room</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Floor</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Capacity</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Action</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {rooms?.map(room => (
              <tr key={room.id}>
                <td className="px-6 py-4">{room.room_number}</td>
                <td className="px-6 py-4">{room.floor}</td>
                <td className="px-6 py-4">{room.capacity}</td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => deleteMutation.mutate(room.id)} className="text-red-600 hover:text-red-900">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
};
export default PGRooms;
