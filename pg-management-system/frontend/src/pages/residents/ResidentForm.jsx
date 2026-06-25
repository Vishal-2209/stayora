import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useEffect, useState } from 'react';
import api from '../../services/api';

const ResidentForm = () => {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm();
  const [selectedPg, setSelectedPg] = useState('');

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const { data: rooms } = useQuery({
    queryKey: ['rooms', selectedPg],
    queryFn: () => api.get(`/rooms/?pg=${selectedPg}`).then(res => res.data),
    enabled: !!selectedPg
  });

  const { data: resident } = useQuery({
    queryKey: ['resident', id],
    queryFn: () => api.get(`/residents/${id}/`).then(res => res.data),
    enabled: isEdit
  });

  useEffect(() => {
    if (resident) {
      reset({
        username: resident.user?.username || '',
        status: resident.status,
        room: resident.room
      });
      if (resident.room_details?.pg) {
        setSelectedPg(resident.room_details.pg);
      }
    }
  }, [resident, reset]);

  const mutation = useMutation({
    mutationFn: async (data) => {
      const res = isEdit ? await api.put(`/residents/${id}/`, data) : await api.post('/residents/', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['residents']);
      navigate('/residents');
    },
    onError: (err) => {
      console.error(err);
      alert('Error saving resident: ' + JSON.stringify(err.response?.data || err.message));
    }
  });

  const onSubmit = (data) => mutation.mutate(data);

  return (
    <div className="max-w-2xl mx-auto bg-white p-8 shadow rounded-lg mb-8">
      <h2 className="text-2xl font-bold mb-6">{isEdit ? 'Edit Tenant Room' : 'Add Tenant via Username'}</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        
        <div>
          <label className="block text-sm font-medium">Tenant Username</label>
          <input 
            {...register('username')} 
            required 
            disabled={isEdit}
            placeholder="Enter the tenant's registered username"
            className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md disabled:bg-gray-100" 
          />
          {!isEdit && <p className="text-sm text-gray-500 mt-1">The tenant must have already created an account.</p>}
        </div>
        
        <div>
          <label className="block text-sm font-medium">PG</label>
          <select value={selectedPg} onChange={(e) => setSelectedPg(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md">
            <option value="">Select PG</option>
            {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium">Room</label>
          <select {...register('room')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" disabled={!selectedPg}>
            <option value="">Select Room</option>
            {rooms?.map(room => <option key={room.id} value={room.id}>{room.room_number} (Cap: {room.capacity})</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium">Status</label>
          <select {...register('status')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md">
            <option value="ACTIVE">Active</option>
            <option value="LEFT">Left</option>
          </select>
        </div>

        <div className="flex justify-end space-x-4">
          <button type="button" onClick={() => navigate('/residents')} className="px-4 py-2 border rounded-md hover:bg-gray-50" disabled={mutation.isPending}>Cancel</button>
          <button type="submit" disabled={mutation.isPending} className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-indigo-400">
            {mutation.isPending ? 'Processing...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};
export default ResidentForm;
