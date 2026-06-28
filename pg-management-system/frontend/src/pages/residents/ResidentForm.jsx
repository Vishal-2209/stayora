import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useEffect, useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import toast from 'react-hot-toast';
import api from '../../services/api';

// Utility to convert data URL to Blob
function dataURLtoBlob(dataurl) {
    var arr = dataurl.split(','), mime = arr[0].match(/:(.*?);/)[1],
        bstr = atob(arr[1]), n = bstr.length, u8arr = new Uint8Array(n);
    while(n--){
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], {type:mime});
}

const ResidentForm = () => {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm();
  const [selectedPg, setSelectedPg] = useState('');
  
  // Webcam state
  const webcamRef = useRef(null);
  const [imageSrc, setImageSrc] = useState(null);

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current.getScreenshot();
    setImageSrc(imageSrc);
  }, [webcamRef]);

  const retake = () => setImageSrc(null);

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
        name: resident.name,
        phone: resident.phone,
        email: resident.email,
        date_of_birth: resident.date_of_birth,
        blood_group: resident.blood_group,
        emergency_contact_name: resident.emergency_contact_name,
        emergency_contact_phone: resident.emergency_contact_phone,
        permanent_address: resident.permanent_address,
        id_proof_type: resident.id_proof_type,
        id_proof_number: resident.id_proof_number,
        status: resident.status,
        room: resident.room
      });
      if (resident.room_details?.pg?.id) {
        setTimeout(() => setSelectedPg(resident.room_details.pg.id), 0);
      } else if (resident.room_details?.pg) {
        setTimeout(() => setSelectedPg(resident.room_details.pg), 0);
      }
    }
  }, [resident, reset]);

  const mutation = useMutation({
    mutationFn: async (data) => {
      const formData = new FormData();
      Object.keys(data).forEach(key => {
        if (data[key] !== null && data[key] !== undefined && data[key] !== '') {
          formData.append(key, data[key]);
        }
      });

      if (imageSrc) {
        const blob = dataURLtoBlob(imageSrc);
        formData.append('image', blob, 'live_capture.jpg');
      }

      const config = {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      };

      const res = isEdit 
        ? await api.put(`/residents/${id}/`, formData, config) 
        : await api.post('/residents/', formData, config);
      return res.data;
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Resident updated successfully!' : 'Resident added successfully!');
      queryClient.invalidateQueries(['residents']);
      navigate('/residents');
    },
    onError: (err) => {
      console.error(err);
      toast.error('Error saving resident: ' + JSON.stringify(err.response?.data || err.message));
    }
  });

  const onSubmit = (data) => mutation.mutate(data);

  return (
    <div className="max-w-4xl mx-auto bg-white subtle-shadow p-8 rounded-2xl mb-8 border border-gray-100">
      <h2 className="text-3xl font-extrabold mb-8 text-gray-800 tracking-tight">{isEdit ? 'Edit Resident' : 'Add New Resident'}</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Live Capture */}
          <div className="md:col-span-2"><h3 className="text-lg font-semibold border-b pb-2 text-indigo-600">Live Face Capture (Required for Attendance)</h3></div>
          <div className="md:col-span-2 flex flex-col items-center bg-gray-50 p-4 rounded-lg border border-gray-200">
            {!imageSrc ? (
              <>
                <Webcam
                  audio={false}
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  className="rounded-md shadow-sm mb-4"
                  videoConstraints={{ facingMode: "user" }}
                />
                <button type="button" onClick={capture} className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 shadow">
                  Capture Face
                </button>
              </>
            ) : (
              <>
                <img src={imageSrc} alt="Captured" className="rounded-md shadow-sm mb-4 max-h-64 object-cover" />
                <button type="button" onClick={retake} className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 shadow">
                  Retake Photo
                </button>
              </>
            )}
            {!imageSrc && !isEdit && <p className="text-sm text-red-500 mt-2">A face capture is required to enable automated attendance.</p>}
          </div>

          {/* Basic Info */}
          <div className="md:col-span-2 mt-2"><h3 className="text-lg font-semibold border-b pb-2">Basic Details</h3></div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Full Name</label>
            <input 
              {...register('name')} 
              required 
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Phone</label>
            <input 
              {...register('phone')} 
              required 
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input 
              type="email"
              {...register('email')} 
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Date of Birth</label>
            <input 
              type="date"
              {...register('date_of_birth')} 
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Blood Group</label>
            <input 
              {...register('blood_group')} 
              placeholder="e.g., O+, A-"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700">Permanent Address</label>
            <textarea 
              {...register('permanent_address')} 
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
              rows="3"
            />
          </div>

          {/* Emergency Contact */}
          <div className="md:col-span-2 mt-4"><h3 className="text-lg font-semibold border-b pb-2">Emergency Contact</h3></div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Contact Name</label>
            <input 
              {...register('emergency_contact_name')} 
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Contact Phone</label>
            <input 
              {...register('emergency_contact_phone')} 
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
            />
          </div>

          {/* ID Proof */}
          <div className="md:col-span-2 mt-4"><h3 className="text-lg font-semibold border-b pb-2">ID Proof</h3></div>
          <div>
            <label className="block text-sm font-medium text-gray-700">ID Type</label>
            <input 
              {...register('id_proof_type')} 
              placeholder="e.g., Aadhar, PAN, Passport"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">ID Number</label>
            <input 
              {...register('id_proof_number')} 
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" 
            />
          </div>

          {/* Placement & Status */}
          <div className="md:col-span-2 mt-4"><h3 className="text-lg font-semibold border-b pb-2">Placement</h3></div>
          <div>
            <label className="block text-sm font-medium text-gray-700">PG</label>
            <select value={selectedPg} onChange={(e) => setSelectedPg(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md bg-white">
              <option value="">Select PG</option>
              {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Room</label>
            <select {...register('room')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md bg-white" disabled={!selectedPg}>
              <option value="">Select Room</option>
              {rooms?.map(room => <option key={room.id} value={room.id}>{room.room_number} (Cap: {room.capacity})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Status</label>
            <select {...register('status')} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md bg-white">
              <option value="ACTIVE">Active</option>
              <option value="LEFT">Left</option>
            </select>
          </div>

        </div>

        <div className="flex justify-end space-x-4 pt-6 border-t mt-6">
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
