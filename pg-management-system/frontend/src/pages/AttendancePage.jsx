import { useState, useRef, useCallback, useMemo } from 'react';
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
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [activeTab, setActiveTab] = useState('TIMELINE'); // 'TIMELINE' or 'ROOMS'
  const webcamRef = useRef(null);

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const { data: logs, isLoading: loadingLogs } = useQuery({
    queryKey: ['attendance_logs'],
    queryFn: () => api.get('/attendance/logs/').then(res => res.data)
  });

  const { data: residents } = useQuery({
    queryKey: ['residents'],
    queryFn: () => api.get('/residents/').then(res => res.data)
  });

  const { data: rooms } = useQuery({
    queryKey: ['rooms', pgId],
    queryFn: () => {
      const url = pgId ? `/rooms/?pg=${pgId}` : '/rooms/';
      return api.get(url).then(res => res.data);
    }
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
      // Auto-select the scanned resident to show their timeline
      if (data.resident?.id) {
        setSelectedResidentId(data.resident.id.toString());
        setActiveTab('TIMELINE');
      }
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

  const pgResidents = useMemo(() => {
    if (!residents) return [];
    if (!pgId) return residents;
    return residents.filter(r => r.room_details?.pg?.toString() === pgId.toString());
  }, [residents, pgId]);

  const displayLogs = useMemo(() => {
    if (!logs) return [];
    if (selectedResidentId) {
      return logs.filter(log => log.resident_details?.id?.toString() === selectedResidentId);
    }
    if (pgId) {
      return logs.filter(log => log.resident_details?.room_details?.pg?.id?.toString() === pgId.toString());
    }
    return logs;
  }, [logs, selectedResidentId, pgId]);

  const selectedResident = useMemo(() => {
    if (!selectedResidentId || !residents) return null;
    return residents.find(r => r.id.toString() === selectedResidentId);
  }, [selectedResidentId, residents]);

  const residentStats = useMemo(() => {
    if (!selectedResidentId || !displayLogs.length) return null;
    const entries = displayLogs.filter(l => l.scan_type === 'ENTRY').length;
    const exits = displayLogs.filter(l => l.scan_type === 'EXIT').length;
    const latest = displayLogs[0];
    return { entries, exits, latest };
  }, [selectedResidentId, displayLogs]);

  // Compute Room Occupancy Data
  const roomOccupancyStats = useMemo(() => {
    if (!rooms || !residents || !logs) return [];
    
    return rooms.map(room => {
      // Find residents assigned to this room
      const assignedResidents = residents.filter(r => r.room === room.id && r.status === 'ACTIVE');
      
      const residentStatuses = assignedResidents.map(res => {
        // Find latest log for this resident
        const residentLogs = logs.filter(l => l.resident_details?.id === res.id);
        const latestLog = residentLogs.length > 0 ? residentLogs[0] : null;
        const isPresent = latestLog ? latestLog.scan_type === 'ENTRY' : false; // Default to false if no logs
        return {
          resident: res,
          isPresent
        };
      });

      const presentCount = residentStatuses.filter(rs => rs.isPresent).length;
      const totalAssigned = residentStatuses.length;
      
      let statusColor = 'gray'; // Empty room
      let bgColor = 'bg-gray-50';
      let borderColor = 'border-gray-200';
      let textColor = 'text-gray-500';
      
      if (totalAssigned > 0) {
        if (presentCount === totalAssigned) {
          statusColor = 'green';
          bgColor = 'bg-emerald-50';
          borderColor = 'border-emerald-200';
          textColor = 'text-emerald-700';
        } else if (presentCount === 0) {
          statusColor = 'red';
          bgColor = 'bg-rose-50';
          borderColor = 'border-rose-200';
          textColor = 'text-rose-700';
        } else {
          statusColor = 'amber';
          bgColor = 'bg-amber-50';
          borderColor = 'border-amber-200';
          textColor = 'text-amber-700';
        }
      }

      return {
        ...room,
        assignedResidents,
        residentStatuses,
        presentCount,
        totalAssigned,
        statusColor,
        bgColor,
        borderColor,
        textColor
      };
    });
  }, [rooms, residents, logs]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-fade-in-up">
      <div>
        <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Access Control & Logs</h2>
        <p className="text-gray-500 mt-1">Scan faces and track resident attendance in real-time.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Left Column: Scanner */}
        <div className="w-full lg:w-1/3 space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-6 h-6 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Mark Attendance
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Select PG</label>
                <select value={pgId} onChange={e => setPgId(e.target.value)} required className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5">
                  <option value="">-- Choose PG --</option>
                  {pgs?.map(pg => <option key={pg.id} value={pg.id}>{pg.name}</option>)}
                </select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Scan Type</label>
                  <select value={scanType} onChange={e => setScanType(e.target.value)} required className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5">
                    <option value="ENTRY">Entry (In)</option>
                    <option value="EXIT">Exit (Out)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Meal (Optional)</label>
                  <select value={mealType} onChange={e => setMealType(e.target.value)} className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5">
                    <option value="">None</option>
                    <option value="BREAKFAST">Breakfast</option>
                    <option value="LUNCH">Lunch</option>
                    <option value="DINNER">Dinner</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Live Camera</label>
                <div className="relative rounded-xl overflow-hidden bg-gray-900 aspect-video flex items-center justify-center border-2 border-dashed border-gray-300">
                  {!imageSrc ? (
                    <Webcam
                      audio={false}
                      ref={webcamRef}
                      screenshotFormat="image/jpeg"
                      className="w-full h-full object-cover"
                      videoConstraints={{ facingMode: "user" }}
                    />
                  ) : (
                    <img src={imageSrc} alt="Captured Face" className="w-full h-full object-cover" />
                  )}
                  
                  {!imageSrc && (
                    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                      <div className="w-32 h-32 border-2 border-white/50 rounded-full"></div>
                      <span className="text-white/70 text-xs mt-2 bg-black/50 px-2 py-1 rounded">Align face in circle</span>
                    </div>
                  )}
                </div>
                
                <div className="mt-3 flex gap-2">
                  {!imageSrc ? (
                    <button type="button" onClick={capture} className="flex-1 bg-white border border-gray-300 text-gray-700 font-semibold py-2 px-4 rounded-lg hover:bg-gray-50 transition shadow-sm">
                      Capture Photo
                    </button>
                  ) : (
                    <button type="button" onClick={retake} className="flex-1 bg-white border border-gray-300 text-gray-700 font-semibold py-2 px-4 rounded-lg hover:bg-gray-50 transition shadow-sm">
                      Retake
                    </button>
                  )}
                </div>
              </div>

              <button type="submit" disabled={markMutation.isPending || !file} className="w-full bg-indigo-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm flex justify-center items-center gap-2 mt-4">
                {markMutation.isPending ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    Processing...
                  </>
                ) : 'Submit Attendance'}
              </button>
              
              {resultMessage && (
                <div className={`mt-4 p-3 rounded-lg flex items-start gap-2 text-sm font-medium ${resultMessage.startsWith('Success') ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                  {resultMessage.startsWith('Success') ? (
                    <svg className="w-5 h-5 shrink-0 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  ) : (
                    <svg className="w-5 h-5 shrink-0 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                  )}
                  {resultMessage}
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Right Column: Search & Display Area */}
        <div className="w-full lg:w-2/3 space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 min-h-[500px]">
            
            {/* Header and Controls */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              
              {/* Tabs */}
              <div className="flex bg-gray-100 p-1 rounded-lg">
                <button
                  onClick={() => setActiveTab('TIMELINE')}
                  className={`px-4 py-2 rounded-md text-sm font-bold transition-colors ${activeTab === 'TIMELINE' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Timeline Log
                </button>
                <button
                  onClick={() => setActiveTab('ROOMS')}
                  className={`px-4 py-2 rounded-md text-sm font-bold transition-colors ${activeTab === 'ROOMS' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Room Occupancy
                </button>
              </div>

              {activeTab === 'TIMELINE' && (
                <div className="w-full sm:w-64">
                  <select 
                    value={selectedResidentId} 
                    onChange={e => setSelectedResidentId(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
                  >
                    <option value="">All Residents</option>
                    {pgResidents.map(r => (
                      <option key={r.id} value={r.id}>{r.name} {r.room_details ? `(${r.room_details.room_number})` : ''}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* TAB CONTENT: TIMELINE */}
            {activeTab === 'TIMELINE' && (
              <>
                {/* Resident Summary Card (if selected) */}
                {selectedResident && (
                  <div className="mb-8 p-5 bg-gradient-to-br from-indigo-50 to-white border border-indigo-100 rounded-xl shadow-sm">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-xl">
                        {selectedResident.name.charAt(0)}
                      </div>
                      <div className="flex-1">
                        <h4 className="text-lg font-bold text-gray-900">{selectedResident.name}</h4>
                        <p className="text-sm text-gray-500">
                          {selectedResident.room_details?.pg?.name} • Room {selectedResident.room_details?.room_number || 'N/A'}
                        </p>
                        <div className="mt-2 flex gap-4 text-sm">
                          <span className="font-medium text-gray-700">Phone: <span className="font-normal text-gray-500">{selectedResident.phone || 'N/A'}</span></span>
                          <span className="font-medium text-gray-700">Status: <span className={`font-bold ${residentStats?.latest?.scan_type === 'ENTRY' ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {residentStats?.latest ? (residentStats.latest.scan_type === 'ENTRY' ? 'In PG' : 'Out') : 'Unknown'}
                          </span></span>
                        </div>
                      </div>
                      <div className="hidden sm:block text-right">
                        <div className="text-2xl font-black text-indigo-600">{residentStats?.entries || 0}</div>
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">Total Entries</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Timeline View */}
                <div className="relative border-l-2 border-gray-100 ml-4 md:ml-6 mt-4 space-y-8 h-[500px] overflow-y-auto pr-4 custom-scrollbar">
                  {loadingLogs ? (
                    <div className="pl-6 text-gray-400 italic">Loading logs...</div>
                  ) : displayLogs.length === 0 ? (
                    <div className="pl-6 text-gray-400 italic">No attendance records found.</div>
                  ) : (
                    displayLogs.map((log) => (
                      <div key={log.id} className="relative pl-6 sm:pl-8 group">
                        <div className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full border-4 border-white ${
                          log.scan_type === 'ENTRY' ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}></div>
                        
                        <div className="bg-gray-50/50 hover:bg-gray-50 p-4 rounded-xl border border-gray-100 transition-colors">
                          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                  log.scan_type === 'ENTRY' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {log.scan_type}
                                </span>
                                <span className="text-sm font-semibold text-gray-900">
                                  {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <span className="text-xs text-gray-400">
                                  {new Date(log.timestamp).toLocaleDateString()}
                                </span>
                              </div>
                              {!selectedResidentId && (
                                <h4 className="font-bold text-indigo-600 text-sm mt-1">{log.resident_details?.name}</h4>
                              )}
                              <p className="text-xs text-gray-500 mt-0.5">
                                {log.resident_details?.room_details?.pg?.name} • Room {log.resident_details?.room_details?.room_number}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {/* TAB CONTENT: ROOM OCCUPANCY */}
            {activeTab === 'ROOMS' && (
              <div className="space-y-6">
                
                <div className="flex flex-wrap gap-4 text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                  <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-emerald-500"></div> All Present</div>
                  <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-amber-500"></div> Partially Present</div>
                  <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-rose-500"></div> All Missing</div>
                  <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-gray-300"></div> Empty Room</div>
                </div>

                {!pgId && <div className="text-amber-600 text-sm font-medium p-3 bg-amber-50 border border-amber-200 rounded-lg">Select a PG from the left to filter rooms. Showing all available rooms.</div>}

                {roomOccupancyStats.length === 0 ? (
                  <div className="text-gray-400 italic mt-8">No rooms found.</div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                    {roomOccupancyStats.map(room => (
                      <div key={room.id} className={`relative p-4 rounded-xl border ${room.borderColor} ${room.bgColor} flex flex-col justify-between aspect-square group transition-all hover:scale-[1.02] hover:shadow-md cursor-default`}>
                        <div>
                          <h4 className={`text-2xl font-black ${room.textColor}`}>Room {room.room_number}</h4>
                          <p className="text-xs text-gray-500 font-medium mt-1">Floor {room.floor}</p>
                        </div>
                        
                        <div>
                          {room.totalAssigned > 0 ? (
                            <div className="flex items-baseline gap-1 mt-3">
                              <span className={`text-3xl font-black ${room.textColor}`}>{room.presentCount}</span>
                              <span className="text-sm font-bold text-gray-400">/ {room.totalAssigned} In</span>
                            </div>
                          ) : (
                            <div className="mt-4 text-sm font-bold text-gray-400">Vacant</div>
                          )}
                        </div>

                        {/* Tooltip / Overlay on Hover for Resident Names */}
                        {room.totalAssigned > 0 && (
                          <div className="absolute inset-0 bg-white/95 border border-gray-200 rounded-xl p-3 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col overflow-y-auto custom-scrollbar z-10 shadow-lg">
                            <h5 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 border-b pb-1">Occupants</h5>
                            <div className="space-y-1.5">
                              {room.residentStatuses.map(rs => (
                                <div key={rs.resident.id} className="flex justify-between items-center">
                                  <span className="text-sm font-semibold text-gray-800 truncate pr-2">{rs.resident.name}</span>
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${rs.isPresent ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      </div>
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 20px; }
      `}} />
    </div>
  );
};

export default AttendancePage;

