import { useState, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Webcam from 'react-webcam';
import api from '../services/api';

const AttendancePage = () => {
  const queryClient = useQueryClient();
  const [file, setFile] = useState(null);
  const [imageSrc, setImageSrc] = useState(null);
  const [pgId, setPgId] = useState('');
  const [scanType, setScanType] = useState('ENTRY');
  const [mealType, setMealType] = useState('');
  const [resultMessage, setResultMessage] = useState('');
  const webcamRef = useRef(null);

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const { data: logs } = useQuery({
    queryKey: ['attendance_logs'],
    queryFn: () => api.get('/attendance/logs/').then(res => res.data)
  });

  const markMutation = useMutation({
    mutationFn: async (formData) => {
      const res = await api.post('/attendance/mark-attendance/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      return res.data;
    },
    onSuccess: (data) => {
      setResultMessage(`Success! Marked ${data.scan_type} for ${data.resident.name}`);
      queryClient.invalidateQueries(['attendance_logs']);
      setFile(null);
      setImageSrc(null);
    },
    onError: (err) => {
      setResultMessage(`Failed: ${err.response?.data?.error || 'Unknown error'}`);
    }
  });

  const capture = useCallback(() => {
    const src = webcamRef.current.getScreenshot();
    setImageSrc(src);
    fetch(src)
      .then(res => res.blob())
      .then(blob => {
        const capturedFile = new File([blob], 'attendance.jpg', { type: 'image/jpeg' });
        setFile(capturedFile);
      });
  }, [webcamRef]);

  const retake = () => {
    setImageSrc(null);
    setFile(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!file || !pgId) {
      setResultMessage('Failed: Please capture face and select PG.');
      return;
    }
    const formData = new FormData();
    formData.append('image', file);
    formData.append('pg_id', pgId);
    formData.append('scan_type', scanType);
    if (mealType) formData.append('meal_type', mealType);
    
    setResultMessage('Processing...');
    markMutation.mutate(formData);
  };

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-2xl font-bold mb-4">Mark Attendance</h2>
        <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
          <div>
            <label className="block text-sm font-medium">PG</label>
            <select value={pgId} onChange={e => setPgId(e.target.value)} required className="mt-1 block w-full px-3 py-2 border rounded-md">
              <option value="">Select PG</option>
              {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium">Scan Type</label>
            <select value={scanType} onChange={e => setScanType(e.target.value)} required className="mt-1 block w-full px-3 py-2 border rounded-md">
              <option value="ENTRY">Entry</option>
              <option value="EXIT">Exit</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium">Meal Type (Optional)</label>
            <select value={mealType} onChange={e => setMealType(e.target.value)} className="mt-1 block w-full px-3 py-2 border rounded-md">
              <option value="">None</option>
              <option value="BREAKFAST">Breakfast</option>
              <option value="LUNCH">Lunch</option>
              <option value="DINNER">Dinner</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2">Live Photo Capture</label>
            {!imageSrc ? (
              <div className="flex flex-col items-start">
                <Webcam
                  audio={false}
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  className="w-full max-w-md h-auto rounded-md border"
                  videoConstraints={{ facingMode: "user" }}
                />
                <button type="button" onClick={capture} className="mt-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">
                  Capture Frame
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-start">
                <img src={imageSrc} alt="Captured Face" className="w-full max-w-md h-auto rounded-md border" />
                <button type="button" onClick={retake} className="mt-2 bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600">
                  Retake Photo
                </button>
              </div>
            )}
          </div>

          <button type="submit" disabled={markMutation.isPending || !file} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:bg-indigo-300">
            {markMutation.isPending ? 'Processing...' : 'Submit Attendance'}
          </button>
          
          {resultMessage && (
            <div className={`mt-4 p-3 rounded-md ${resultMessage.startsWith('Success') ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
              {resultMessage}
            </div>
          )}
        </form>
      </div>

      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-bold mb-4">Recent Attendance Logs</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Resident</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">PG & Room</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Scan Type</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {logs?.map(log => (
                <tr key={log.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(log.timestamp).toLocaleString()}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{log.resident_details?.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{log.resident_details?.room_details?.pg?.name} - {log.resident_details?.room_details?.room_number}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${log.scan_type === 'ENTRY' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {log.scan_type}
                    </span>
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

export default AttendancePage;
