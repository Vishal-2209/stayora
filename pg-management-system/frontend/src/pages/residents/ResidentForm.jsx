import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useEffect, useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import toast from 'react-hot-toast';
import api from '../../services/api';
import Modal from '../../components/Modal';

// Utility to convert data URL to Blob
function dataURLtoBlob(dataurl) {
    var arr = dataurl.split(','), mime = arr[0].match(/:(.*?);/)[1],
        bstr = atob(arr[1]), n = bstr.length, u8arr = new Uint8Array(n);
    while(n--){
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], {type:mime});
}

const inputClass = "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition";

const ResidentForm = ({ isOpen, onClose, residentId }) => {
  const isEdit = !!residentId;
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
    queryFn: () => api.get('/pgs/').then(res => res.data),
    enabled: isOpen
  });

  const { data: rooms } = useQuery({
    queryKey: ['rooms', selectedPg],
    queryFn: () => api.get(`/rooms/?pg=${selectedPg}`).then(res => res.data),
    enabled: !!selectedPg && isOpen
  });

  const { data: resident, isLoading } = useQuery({
    queryKey: ['resident', residentId],
    queryFn: () => api.get(`/residents/${residentId}/`).then(res => res.data),
    enabled: isEdit && isOpen
  });

  useEffect(() => {
    if (!isOpen) {
      reset({
        name: '', phone: '', email: '', date_of_birth: '', blood_group: '',
        emergency_contact_name: '', emergency_contact_phone: '', permanent_address: '',
        id_proof_type: '', id_proof_number: '', status: 'ACTIVE', room: ''
      });
      setSelectedPg('');
      setImageSrc(null);
      return;
    }
    if (isEdit && resident) {
      setTimeout(() => {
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
          setSelectedPg(resident.room_details.pg.id);
        } else if (resident.room_details?.pg) {
          setSelectedPg(resident.room_details.pg);
        }
      }, 0);
    }
  }, [resident, reset, isOpen, isEdit]);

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
        ? await api.put(`/residents/${residentId}/`, formData, config) 
        : await api.post('/residents/', formData, config);
      return res.data;
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Resident updated successfully!' : 'Resident added successfully!');
      queryClient.invalidateQueries(['residents']);
      onClose();
    },
    onError: (err) => {
      console.error(err);
      toast.error('Error saving resident: ' + JSON.stringify(err.response?.data || err.message));
    }
  });

  const onSubmit = (data) => mutation.mutate(data);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Resident' : 'Add New Resident'}
      subtitle={isEdit ? 'Modify resident details' : 'Register a new resident with face capture'}
    >
      {isEdit && isLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Live Capture */}
            <div className="md:col-span-2">
              <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">Live Face Capture (Required for Attendance)</p>
              <div className="flex flex-col items-center bg-gray-50 p-4 rounded-lg border border-gray-200">
                {!imageSrc ? (
                  <>
                    <Webcam
                      audio={false}
                      ref={webcamRef}
                      screenshotFormat="image/jpeg"
                      className="rounded-md shadow-sm mb-4"
                      videoConstraints={{ facingMode: "user" }}
                    />
                    <button type="button" onClick={capture} className="bg-indigo-600 text-white px-4 py-2 text-sm font-semibold rounded-md hover:bg-indigo-700 shadow-sm transition">
                      Capture Face
                    </button>
                  </>
                ) : (
                  <>
                    <img src={imageSrc} alt="Captured" className="rounded-md shadow-sm mb-4 max-h-64 object-cover" />
                    <button type="button" onClick={retake} className="bg-gray-600 text-white px-4 py-2 text-sm font-semibold rounded-md hover:bg-gray-700 shadow-sm transition">
                      Retake Photo
                    </button>
                  </>
                )}
                {!imageSrc && !isEdit && <p className="text-sm text-red-500 mt-2 font-medium">A face capture is required to enable automated attendance.</p>}
              </div>
            </div>

            {/* Basic Info */}
            <div className="md:col-span-2 mt-2"><p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">Basic Details</p></div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input {...register('name')} required className={inputClass} placeholder="John Doe" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input {...register('phone')} required className={inputClass} placeholder="+91 9876543210" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" {...register('email')} className={inputClass} placeholder="john@example.com" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
              <input type="date" {...register('date_of_birth')} className={inputClass} />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
              <input {...register('blood_group')} placeholder="e.g., O+, A-" className={inputClass} />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Permanent Address</label>
              <textarea {...register('permanent_address')} className={inputClass} rows="2" placeholder="Full permanent address" />
            </div>

            {/* Emergency Contact */}
            <div className="md:col-span-2 mt-4"><p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">Emergency Contact</p></div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contact Name</label>
              <input {...register('emergency_contact_name')} className={inputClass} placeholder="Jane Doe" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contact Phone</label>
              <input {...register('emergency_contact_phone')} className={inputClass} placeholder="+91 1234567890" />
            </div>

            {/* ID Proof */}
            <div className="md:col-span-2 mt-4"><p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">ID Proof</p></div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ID Type</label>
              <input {...register('id_proof_type')} placeholder="e.g., Aadhar, PAN, Passport" className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ID Number</label>
              <input {...register('id_proof_number')} className={inputClass} placeholder="ID Number" />
            </div>

            {/* Placement & Status */}
            <div className="md:col-span-2 mt-4"><p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">Placement</p></div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">PG</label>
              <select value={selectedPg} onChange={(e) => setSelectedPg(e.target.value)} required className={inputClass}>
                <option value="">Select PG</option>
                {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Room</label>
              <select {...register('room')} required className={inputClass} disabled={!selectedPg}>
                <option value="">Select Room</option>
                {rooms?.map(room => <option key={room.id} value={room.id}>{room.room_number} (Cap: {room.capacity})</option>)}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select {...register('status')} required className={inputClass}>
                <option value="ACTIVE">Active</option>
                <option value="LEFT">Left</option>
              </select>
            </div>

          </div>

          <div className="flex justify-end gap-3 pt-5 border-t border-gray-100">
            <button type="button" onClick={onClose} className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition" disabled={mutation.isPending}>Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition">
              {mutation.isPending ? 'Processing...' : isEdit ? 'Update Resident' : 'Save Resident'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default ResidentForm;
