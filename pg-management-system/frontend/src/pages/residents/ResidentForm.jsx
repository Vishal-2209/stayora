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
  const [images, setImages] = useState(null);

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
      reset(resident);
      if (resident.room_details?.pg) {
        setSelectedPg(resident.room_details.pg);
      }
    }
  }, [resident, reset]);

  const mutation = useMutation({
    mutationFn: async (data) => {
      const res = isEdit ? await api.put(`/residents/${id}/`, data) : await api.post('/residents/', data);
      const residentId = res.data.id;
      if (images && images.length > 0) {
        for (let i = 0; i < images.length; i++) {
          const formData = new FormData();
          formData.append('image', images[i]);
          await api.post(`/residents/${residentId}/upload_image/`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
        }
      }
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

  const deleteImageMutation = useMutation({
    mutationFn: (imageId) => api.delete(`/residents/${id}/delete_image/`, { data: { image_id: imageId } }),
    onSuccess: () => queryClient.invalidateQueries(['resident', id])
  });

  const onSubmit = (data) => mutation.mutate(data);

  return (
    <div className="max-w-2xl mx-auto bg-white p-8 shadow rounded-lg mb-8">
      <h2 className="text-2xl font-bold mb-6">{isEdit ? 'Edit Resident' : 'Add Resident'}</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div><label className="block text-sm font-medium">Name</label><input {...register('name')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" /></div>
        <div><label className="block text-sm font-medium">Phone</label><input {...register('phone')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" /></div>
        <div><label className="block text-sm font-medium">Email</label><input type="email" {...register('email')} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" /></div>
        <div><label className="block text-sm font-medium">Joining Date</label><input type="date" {...register('joining_date')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" /></div>
        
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

        <div>
          <label className="block text-sm font-medium">Upload Face Images (Multiple)</label>
          <input type="file" multiple accept="image/*" onChange={(e) => setImages(e.target.files)} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
        </div>

        {isEdit && resident?.images?.length > 0 && (
          <div>
            <label className="block text-sm font-medium mb-2">Existing Images</label>
            <div className="flex flex-wrap gap-4">
              {resident.images.map(img => (
                <div key={img.id} className="relative">
                  <img src={import.meta.env.MODE === 'production' ? img.image : `http://localhost:8000${img.image}`} alt="Face" className="w-24 h-24 object-cover rounded-md shadow-sm" />
                  <button type="button" onClick={() => deleteImageMutation.mutate(img.id)} className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold shadow-md hover:bg-red-700">x</button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end space-x-4">
          <button type="button" onClick={() => navigate('/residents')} className="px-4 py-2 border rounded-md hover:bg-gray-50" disabled={mutation.isPending}>Cancel</button>
          <button type="submit" disabled={mutation.isPending} className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-indigo-400">
            {mutation.isPending ? 'Processing (this may take a while first time)...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};
export default ResidentForm;
