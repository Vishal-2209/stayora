import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal';
import api from '../../services/api';
import StaffForm from './StaffForm';

const StaffList = () => {
  const queryClient = useQueryClient();
  const [selectedStaffIds, setSelectedStaffIds] = useState([]);
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);

  const { data: staff, isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: () => api.get('/staff/').then(res => res.data)
  });

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const getPgName = (pgId) => {
    const pg = pgs?.find(p => p.id === pgId);
    return pg ? pg.name : 'Unassigned';
  };

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/staff/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries(['staff']);
    }
  });

  const handleDelete = (id) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Staff Member',
      message: 'Are you sure you want to delete this staff member? This action cannot be undone.',
      action: () => {
        deleteMutation.mutate(id, {
          onSuccess: () => toast.success('Staff member deleted successfully.'),
          onError: () => toast.error('Failed to delete staff member.')
        });
      }
    });
  };

  const handleBulkDelete = () => {
    if (selectedStaffIds.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: 'Delete Selected Staff',
      message: `Are you sure you want to delete ${selectedStaffIds.length} staff member(s)?`,
      action: () => {
        Promise.all(selectedStaffIds.map(id => api.delete(`/staff/${id}/`)))
          .then(() => {
            queryClient.invalidateQueries(['staff']);
            setSelectedStaffIds([]);
            toast.success(`Successfully deleted ${selectedStaffIds.length} staff member(s).`);
          })
          .catch(() => {
            queryClient.invalidateQueries(['staff']);
            toast.error('Failed to delete some staff members.');
          });
      }
    });
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedStaffIds(staff?.map(s => s.id) || []);
    } else {
      setSelectedStaffIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedStaffIds(prev => 
      prev.includes(id) ? prev.filter(sId => sId !== id) : [...prev, id]
    );
  };

  const handleEdit = (id) => {
    setEditingStaffId(id);
    setIsFormOpen(true);
  };

  const handleCreate = () => {
    setEditingStaffId(null);
    setIsFormOpen(true);
  };

  if (isLoading) return <div className="p-8 text-center text-gray-500">Loading staff...</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <h1 className="text-xl font-bold text-gray-900">Staff Management</h1>
        <button
          onClick={handleCreate}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700 transition shadow-sm"
        >
          + Add Staff
        </button>
      </div>

      {selectedStaffIds.length > 0 && (
        <div className="bg-indigo-50 border border-indigo-100 p-3 rounded-lg flex items-center justify-between shadow-sm">
          <span className="text-indigo-800 font-medium text-sm">{selectedStaffIds.length} staff selected</span>
          <button 
            onClick={handleBulkDelete}
            className="bg-red-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-red-700 transition shadow-sm"
          >
            Delete Selected
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50/80 text-gray-500 font-semibold text-xs uppercase tracking-wider">
              <tr>
                <th scope="col" className="px-6 py-4 text-left w-12">
                  <input 
                    type="checkbox" 
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                    checked={staff?.length > 0 && selectedStaffIds.length === staff?.length}
                    onChange={handleSelectAll}
                  />
                </th>
                <th scope="col" className="px-6 py-4 text-left">Staff Name</th>
                <th scope="col" className="px-6 py-4 text-left">Role</th>
                <th scope="col" className="px-6 py-4 text-left">PG Assigned</th>
                <th scope="col" className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100 text-sm">
              {staff?.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-400">
                    <p className="text-lg font-medium mb-1">No staff members found</p>
                    <p className="text-sm">Click "Add Staff" to create a manager or chef.</p>
                  </td>
                </tr>
              ) : (
                staff?.map((member) => (
                  <tr 
                    key={member.id} 
                    className={`hover:bg-gray-50 transition-colors ${selectedStaffIds.includes(member.id) ? 'bg-indigo-50/30' : ''}`}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input 
                        type="checkbox"
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                        checked={selectedStaffIds.includes(member.id)}
                        onChange={() => handleSelectOne(member.id)}
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="h-9 w-9 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm">
                          {(member.first_name?.[0] || member.username[0]).toUpperCase()}
                        </div>
                        <div className="ml-3">
                          <p className="font-semibold text-gray-900">{member.first_name} {member.last_name}</p>
                          <p className="text-xs text-gray-500">@{member.username} • {member.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        member.role === 'MANAGER' ? 'bg-blue-100 text-blue-800 border-blue-200' : 'bg-orange-100 text-orange-800 border-orange-200'
                      } border`}>
                        {member.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-600 font-medium">
                      {getPgName(member.pg)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                      <button onClick={() => handleEdit(member.id)} className="px-3 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 hover:text-indigo-900 rounded-md transition-colors">Edit</button>
                      <button onClick={() => handleDelete(member.id)} className="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-900 rounded-md transition-colors">Delete</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      <ConfirmModal 
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={() => {
          if (confirmModal.action) confirmModal.action();
          setConfirmModal({ ...confirmModal, isOpen: false });
        }}
        onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })}
      />

      <StaffForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        staffId={editingStaffId}
      />
    </div>
  );
};

export default StaffList;
