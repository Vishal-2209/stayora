import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal';
import ResidentForm from './ResidentForm';

const ResidentList = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingResidentId, setEditingResidentId] = useState(null);

  const { data: residents, isLoading } = useQuery({
    queryKey: ['residents', search],
    queryFn: () => api.get(`/residents/?search=${search}`).then(res => res.data)
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/residents/${id}/`),
    onSuccess: () => queryClient.invalidateQueries(['residents'])
  });

  const handleSelectAll = (e) => {
    if (e.target.checked && residents) {
      setSelectedIds(residents.map(r => r.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(selectedId => selectedId !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleBulkDelete = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Bulk Delete Residents',
      message: `Are you sure you want to delete ${selectedIds.length} residents? This action cannot be undone.`,
      action: async () => {
        try {
          await Promise.all(selectedIds.map(id => api.delete(`/residents/${id}/`)));
          setSelectedIds([]);
          queryClient.invalidateQueries(['residents']);
          toast.success(`${selectedIds.length} residents deleted successfully.`);
        } catch (error) {
          console.error('Error deleting residents:', error);
          toast.error('Failed to delete some residents.');
        }
      }
    });
  };

  const handleDeleteOne = (id) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Resident',
      message: 'Are you sure you want to delete this resident? This action cannot be undone.',
      action: () => {
        deleteMutation.mutate(id, {
          onSuccess: () => toast.success('Resident deleted successfully.'),
          onError: () => toast.error('Failed to delete resident.')
        });
      }
    });
  };

  const handleCreate = () => {
    setEditingResidentId(null);
    setIsFormOpen(true);
  };

  const handleEdit = (id) => {
    setEditingResidentId(id);
    setIsFormOpen(true);
  };

  if (isLoading) return <div className="flex justify-center p-8"><span className="text-gray-500 font-medium">Loading residents...</span></div>;

  const isAllSelected = residents?.length > 0 && selectedIds.length === residents.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Resident Management</h1>
        <button onClick={handleCreate} className="px-3 py-1.5 bg-gray-900 text-white text-sm font-medium rounded-md hover:bg-gray-800 transition">+ Add Resident</button>
      </div>

      <div className="card p-3 flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="relative flex-1 w-full max-w-sm">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>
          <input type="text" placeholder="Search by name or phone..." className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-gray-900 focus:border-gray-900 transition" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {selectedIds.length > 0 && (
          <button onClick={handleBulkDelete} className="px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition">Delete ({selectedIds.length})</button>
        )}
      </div>

      <div className="card overflow-hidden">
        <table className="min-w-full text-sm">
          <thead><tr className="border-b border-gray-100">
            <th className="px-4 py-3 w-10"><input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} className="rounded border-gray-300" /></th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Resident</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Contact</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Room</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wide">Actions</th>
          </tr></thead>
          <tbody className="divide-y divide-gray-50">
            {residents?.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-gray-400">No residents found.</td></tr>
            ) : residents?.map(r => (
              <tr key={r.id} className="hover:bg-gray-50 transition">
                <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.includes(r.id)} onChange={() => handleSelectOne(r.id)} className="rounded border-gray-300" /></td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center text-xs font-semibold text-gray-600">{r.name.charAt(0).toUpperCase()}</div>
                    <span className="font-medium text-gray-900">{r.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-gray-600">{r.phone}</td>
                <td className="px-4 py-3">
                  <div className="text-gray-900">{r.room_details?.pg?.name || '-'}</div>
                  <div className="text-xs text-gray-500">Room {r.room_details?.room_number || '-'}</div>
                </td>
                <td className="px-4 py-3"><span className={`px-2 py-0.5 text-xs font-medium rounded ${r.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>{r.status}</span></td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button onClick={() => handleEdit(r.id)} className="px-3 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 hover:text-indigo-900 rounded-md text-xs font-semibold transition-colors">Edit</button>
                  <button onClick={() => handleDeleteOne(r.id)} className="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-900 rounded-md text-xs font-semibold transition-colors">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
      <ResidentForm isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} residentId={editingResidentId} />
    </div>
  );
};
export default ResidentList;
