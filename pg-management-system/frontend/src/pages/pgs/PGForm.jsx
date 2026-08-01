import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import Modal from '../../components/Modal';

const AMENITIES = ['WiFi', 'AC', 'Food Included', 'Laundry', 'RO Water', 'Housekeeping', 'Power Backup', 'Parking', 'TV'];

const inputClass = "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition";

const PGForm = ({ isOpen, onClose, pgId }) => {
  const isEdit = !!pgId;
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm();

  const { data: pgData, isLoading } = useQuery({ 
    queryKey: ['pg', pgId], 
    queryFn: () => api.get(`/pgs/${pgId}/`).then(res => res.data), 
    enabled: isEdit && isOpen 
  });

  useEffect(() => {
    if (!isOpen) {
      reset({
        name: '', capacity: '', gender_type: 'COED', address: '', 
        manager_name: '', manager_phone: '', manager_email: '', 
        amenities_array: [], rules: ''
      });
      return;
    }
    
    if (isEdit && pgData) {
      setTimeout(() => {
        const d = { ...pgData };
        d.amenities_array = d.amenities ? d.amenities.split(',').map(s => s.trim()) : [];
        reset(d);
      }, 0);
    }
  }, [pgData, reset, isOpen, isEdit]);

  const mutation = useMutation({
    mutationFn: async (data) => {
      const payload = { ...data };
      payload.amenities = payload.amenities_array ? payload.amenities_array.join(', ') : '';
      delete payload.amenities_array;
      const res = isEdit ? await api.put(`/pgs/${pgId}/`, payload) : await api.post('/pgs/', payload);
      return res.data;
    },
    onSuccess: () => { 
      toast.success(isEdit ? 'PG updated.' : 'PG created.'); 
      queryClient.invalidateQueries(['pgs']); 
      onClose();
    },
    onError: (err) => toast.error('Error: ' + JSON.stringify(err.response?.data || err.message))
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit PG Accommodation' : 'Add New PG Accommodation'}
      subtitle={isEdit ? 'Modify details for this PG' : 'Create a new PG to start managing rooms and residents'}
    >
      {isEdit && isLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : (
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">Basic Details</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Name</label><input {...register('name')} required className={inputClass} placeholder="e.g. Sunrise PG" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label><input type="number" {...register('capacity')} required className={inputClass} placeholder="Total beds" /></div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                <select {...register('gender_type')} className={inputClass}>
                  <option value="COED">Co-ed</option>
                  <option value="MALE">Boys Only</option>
                  <option value="FEMALE">Girls Only</option>
                </select>
              </div>
              <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 mb-1">Address</label><textarea {...register('address')} required className={inputClass} rows={2} /></div>
            </div>
          </div>

          <div className="border-t border-gray-100 pt-5">
            <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">Manager Contact</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Name</label><input {...register('manager_name')} className={inputClass} /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Phone</label><input {...register('manager_phone')} className={inputClass} /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Email</label><input type="email" {...register('manager_email')} className={inputClass} /></div>
            </div>
          </div>

          <div className="border-t border-gray-100 pt-5">
            <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">Facilities</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {AMENITIES.map(a => (
                <label key={a} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" value={a} {...register('amenities_array')} className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4" />
                  {a}
                </label>
              ))}
            </div>
            <div className="mt-4"><label className="block text-sm font-medium text-gray-700 mb-1">Rules (optional)</label><textarea {...register('rules')} className={inputClass} rows={2} placeholder="e.g. No entry after 10 PM" /></div>
          </div>

          <div className="flex justify-end gap-3 pt-5 border-t border-gray-100">
            <button type="button" onClick={onClose} className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition">Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm">
              {mutation.isPending ? 'Saving...' : isEdit ? 'Update PG' : 'Create PG'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default PGForm;
