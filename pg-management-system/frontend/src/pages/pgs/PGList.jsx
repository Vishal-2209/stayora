import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal';

const PGList = () => {
  const queryClient = useQueryClient();
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });

  const { data: pgs, isLoading } = useQuery({ queryKey: ['pgs'], queryFn: () => api.get('/pgs/').then(res => res.data) });

  const deleteMutation = useMutation({ mutationFn: (id) => api.delete(`/pgs/${id}/`), onSuccess: () => queryClient.invalidateQueries(['pgs']) });

  const handleSelectAll = (e) => setSelectedIds(e.target.checked && pgs ? pgs.map(p => p.id) : []);
  const handleSelectOne = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);

  const handleBulkDelete = () => {
    setConfirmModal({
      isOpen: true, title: 'Delete Selected PGs', message: `Delete ${selectedIds.length} PGs? This cannot be undone.`,
      action: async () => {
        await Promise.all(selectedIds.map(id => api.delete(`/pgs/${id}/`)));
        setSelectedIds([]);
        queryClient.invalidateQueries(['pgs']);
        toast.success('PGs deleted.');
      }
    });
  };

  const handleDeleteOne = (id) => {
    setConfirmModal({
      isOpen: true, title: 'Delete PG', message: 'Delete this PG? This cannot be undone.',
      action: () => deleteMutation.mutate(id, { onSuccess: () => toast.success('PG deleted.'), onError: () => toast.error('Failed.') })
    });
  };

  if (isLoading) return <div className="flex justify-center p-8 text-sm text-gray-400">Loading...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">PG Management</h1>
        <Link to="/pgs/new" className="px-3 py-1.5 bg-gray-900 text-white text-sm font-medium rounded-md hover:bg-gray-800 transition">+ Add PG</Link>
      </div>
      {selectedIds.length > 0 && (
        <div className="card p-3 flex items-center justify-between">
          <span className="text-sm text-gray-600">{selectedIds.length} selected</span>
          <button onClick={handleBulkDelete} className="px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition">Delete</button>
        </div>
      )}

      <div className="card overflow-hidden">
        <table className="min-w-full text-sm">
          <thead><tr className="border-b border-gray-100">
            <th className="px-4 py-3 w-10"><input type="checkbox" checked={pgs?.length > 0 && selectedIds.length === pgs.length} onChange={handleSelectAll} className="rounded border-gray-300" /></th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">PG</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Capacity</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wide">Actions</th>
          </tr></thead>
          <tbody className="divide-y divide-gray-50">
            {pgs?.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-12 text-center text-sm text-gray-400">No PGs found. Create your first one.</td></tr>
            ) : pgs?.map(pg => (
              <tr key={pg.id} className={`hover:bg-gray-50 transition ${selectedIds.includes(pg.id) ? 'bg-gray-50' : ''}`}>
                <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.includes(pg.id)} onChange={() => handleSelectOne(pg.id)} className="rounded border-gray-300" /></td>
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-900">{pg.name}</div>
                  <div className="text-xs text-gray-500 truncate max-w-[300px]">{pg.address}</div>
                </td>
                <td className="px-4 py-3"><span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded">{pg.capacity} beds</span></td>
                <td className="px-4 py-3 text-right space-x-3">
                  <Link to={`/pgs/${pg.id}/rooms`} className="text-indigo-600 hover:text-indigo-800 text-sm font-medium">Rooms</Link>
                  <Link to={`/pgs/${pg.id}/edit`} className="text-gray-600 hover:text-gray-900 text-sm font-medium">Edit</Link>
                  <button onClick={() => handleDeleteOne(pg.id)} className="text-red-500 hover:text-red-700 text-sm font-medium">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmModal isOpen={confirmModal.isOpen} title={confirmModal.title} message={confirmModal.message} onConfirm={() => { confirmModal.action?.(); setConfirmModal({ ...confirmModal, isOpen: false }); }} onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })} />
    </div>
  );
};

export default PGList;
