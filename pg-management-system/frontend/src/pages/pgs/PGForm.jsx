import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useEffect } from 'react';
import api from '../../services/api';

const PGForm = () => {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm();

  const { data: pgData } = useQuery({
    queryKey: ['pg', id],
    queryFn: () => api.get(`/pgs/${id}/`).then(res => res.data),
    enabled: isEdit
  });

  useEffect(() => {
    if (pgData) reset(pgData);
  }, [pgData, reset]);

  const mutation = useMutation({
    mutationFn: (data) => isEdit ? api.put(`/pgs/${id}/`, data) : api.post('/pgs/', data),
    onSuccess: () => {
      queryClient.invalidateQueries(['pgs']);
      navigate('/pgs');
    }
  });

  const onSubmit = (data) => mutation.mutate(data);

  return (
    <div className="max-w-2xl mx-auto bg-white p-8 shadow rounded-lg">
      <h2 className="text-2xl font-bold mb-6">{isEdit ? 'Edit PG' : 'Add New PG'}</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700">PG Name</label>
          <input {...register('name')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Address</label>
          <textarea {...register('address')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Capacity</label>
          <input type="number" {...register('capacity')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
        </div>
        <div className="flex justify-end space-x-4">
          <button type="button" onClick={() => navigate('/pgs')} className="px-4 py-2 border rounded-md text-gray-700 hover:bg-gray-50">Cancel</button>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Save</button>
        </div>
      </form>
    </div>
  );
};
export default PGForm;
