import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api';

const AMENITIES_LIST = [
  'WiFi', 'AC', 'Food Included', 'Laundry', 
  'RO Water', 'Housekeeping', 'Power Backup', 'Parking', 'TV'
];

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
    if (pgData) {
      // Convert comma-separated string back to array for checkboxes
      const formattedData = { ...pgData };
      if (formattedData.amenities) {
        formattedData.amenities_array = formattedData.amenities.split(',').map(s => s.trim());
      } else {
        formattedData.amenities_array = [];
      }
      reset(formattedData);
    }
  }, [pgData, reset]);

  const mutation = useMutation({
    mutationFn: async (data) => {
      // Convert amenities array back to comma-separated string
      const payload = { ...data };
      payload.amenities = payload.amenities_array ? payload.amenities_array.join(', ') : '';
      delete payload.amenities_array;

      const res = isEdit ? await api.put(`/pgs/${id}/`, payload) : await api.post('/pgs/', payload);
      return res.data;
    },
    onSuccess: () => {
      toast.success(isEdit ? 'PG updated successfully!' : 'PG added successfully!');
      queryClient.invalidateQueries(['pgs']);
      navigate('/pgs');
    },
    onError: (err) => {
      console.error(err);
      toast.error('Error saving PG: ' + JSON.stringify(err.response?.data || err.message));
    }
  });

  const onSubmit = (data) => mutation.mutate(data);

  return (
    <div className="max-w-4xl mx-auto bg-white subtle-shadow p-8 rounded-2xl mb-8 border border-gray-100">
      <h2 className="text-3xl font-extrabold mb-8 text-gray-800 tracking-tight">{isEdit ? 'Edit PG Specifications' : 'Add New PG'}</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Basic Details */}
          <div className="md:col-span-2"><h3 className="text-lg font-semibold border-b pb-2">Basic Details</h3></div>
          <div>
            <label className="block text-sm font-medium text-gray-700">PG Name</label>
            <input {...register('name')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Capacity</label>
            <input type="number" {...register('capacity')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Gender Type</label>
            <select {...register('gender_type')} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md bg-white">
              <option value="COED">Co-ed</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700">Address</label>
            <textarea {...register('address')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" rows="2" />
          </div>

          {/* Manager Details */}
          <div className="md:col-span-2 mt-4"><h3 className="text-lg font-semibold border-b pb-2">Manager Contact</h3></div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Manager Name</label>
            <input {...register('manager_name')} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Manager Phone</label>
            <input {...register('manager_phone')} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Manager Email</label>
            <input type="email" {...register('manager_email')} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
          </div>

          {/* Facilities and Rules */}
          <div className="md:col-span-2 mt-4"><h3 className="text-lg font-semibold border-b pb-2">Facilities & Rules</h3></div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-3">Select Amenities</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200">
              {AMENITIES_LIST.map(amenity => (
                <label key={amenity} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    value={amenity}
                    {...register('amenities_array')}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                  />
                  <span className="text-sm text-gray-700">{amenity}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700">Additional PG Rules (Optional)</label>
            <textarea {...register('rules')} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" rows="3" placeholder="E.g. No entry after 10 PM, visitors allowed only in lobby area..." />
          </div>
        </div>

        <div className="flex justify-end space-x-4 pt-6 border-t mt-6">
          <button type="button" onClick={() => navigate('/pgs')} className="px-4 py-2 border rounded-md text-gray-700 hover:bg-gray-50">Cancel</button>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-indigo-400" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};
export default PGForm;
