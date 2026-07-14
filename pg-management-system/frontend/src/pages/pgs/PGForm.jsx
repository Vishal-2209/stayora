import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api';

const AMENITIES = ['WiFi', 'AC', 'Food Included', 'Laundry', 'RO Water', 'Housekeeping', 'Power Backup', 'Parking', 'TV'];

const inputClass = "w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-gray-900 focus:border-gray-900 transition";

const PGForm = () => {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm();

  const { data: pgData } = useQuery({ queryKey: ['pg', id], queryFn: () => api.get(`/pgs/${id}/`).then(res => res.data), enabled: isEdit });

  useEffect(() => {
    if (pgData) {
      const d = { ...pgData };
      d.amenities_array = d.amenities ? d.amenities.split(',').map(s => s.trim()) : [];
      reset(d);
    }
  }, [pgData, reset]);

  const mutation = useMutation({
    mutationFn: async (data) => {
      const payload = { ...data };
      payload.amenities = payload.amenities_array ? payload.amenities_array.join(', ') : '';
      delete payload.amenities_array;
      const res = isEdit ? await api.put(`/pgs/${id}/`, payload) : await api.post('/pgs/', payload);
      return res.data;
    },
    onSuccess: () => { toast.success(isEdit ? 'PG updated.' : 'PG created.'); queryClient.invalidateQueries(['pgs']); navigate('/pgs'); },
    onError: (err) => toast.error('Error: ' + JSON.stringify(err.response?.data || err.message))
  });

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-bold text-gray-900 mb-4">{isEdit ? 'Edit PG' : 'Add New PG'}</h1>
      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="card p-5 space-y-5">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Basic Details</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Name</label><input {...register('name')} required className={inputClass} /></div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label><input type="number" {...register('capacity')} required className={inputClass} /></div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Gender</label><select {...register('gender_type')} className={inputClass}><option value="COED">Co-ed</option><option value="MALE">Male</option><option value="FEMALE">Female</option></select></div>
            <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 mb-1">Address</label><textarea {...register('address')} required className={inputClass} rows={2} /></div>
          </div>
        </div>

        <div className="border-t border-gray-100 pt-5">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Manager Contact</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Name</label><input {...register('manager_name')} className={inputClass} /></div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Phone</label><input {...register('manager_phone')} className={inputClass} /></div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Email</label><input type="email" {...register('manager_email')} className={inputClass} /></div>
          </div>
        </div>

        <div className="border-t border-gray-100 pt-5">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Facilities</p>
          <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
            {AMENITIES.map(a => (
              <label key={a} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input type="checkbox" value={a} {...register('amenities_array')} className="rounded border-gray-300" />
                {a}
              </label>
            ))}
          </div>
          <div className="mt-4"><label className="block text-sm font-medium text-gray-700 mb-1">Rules (optional)</label><textarea {...register('rules')} className={inputClass} rows={2} placeholder="e.g. No entry after 10 PM" /></div>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
          <button type="button" onClick={() => navigate('/pgs')} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition">Cancel</button>
          <button type="submit" disabled={mutation.isPending} className="px-4 py-2 text-sm font-medium text-white bg-gray-900 rounded-md hover:bg-gray-800 disabled:opacity-50 transition">
            {mutation.isPending ? 'Saving...' : isEdit ? 'Update' : 'Create'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default PGForm;
