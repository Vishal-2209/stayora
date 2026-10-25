import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import PageHeader from '../../components/PageHeader';
import { useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal';
import PGForm from './PGForm';
import useAuthStore from '../../store/useAuthStore';

const PGList = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore(s => s.user);
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPgId, setEditingPgId] = useState(null);

  const { data: pgs, isLoading } = useQuery({ queryKey: ['pgs'], queryFn: () => api.get('/pgs/').then(res => res.data) });

  const deleteMutation = useMutation({ mutationFn: (id) => api.delete(`/pgs/${id}/`), onSuccess: () => queryClient.invalidateQueries(['pgs']) });

  const handleSelectAll = (e) => setSelectedIds(e.target.checked && pgs ? pgs.map(p => p.id) : []);
  const handleSelectOne = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);

  const handleBulkDelete = () => {
    setConfirmModal({
      isOpen: true, title: 'Delete Selected Properties', message: `Delete ${selectedIds.length} properties? This cannot be undone.`,
      action: async () => {
        await Promise.all(selectedIds.map(id => api.delete(`/pgs/${id}/`)));
        setSelectedIds([]);
        queryClient.invalidateQueries(['pgs']);
        toast.success('Properties deleted.');
      }
    });
  };

  const handleDeleteOne = (id) => {
    setConfirmModal({
      isOpen: true, title: 'Delete Property', message: 'Delete this property? This cannot be undone.',
      action: () => deleteMutation.mutate(id, { onSuccess: () => toast.success('Property deleted.'), onError: () => toast.error('Failed.') })
    });
  };

  const handleCreate = () => {
    setEditingPgId(null);
    setIsFormOpen(true);
  };

  const handleEdit = (id) => {
    setEditingPgId(id);
    setIsFormOpen(true);
  };

  if (isLoading) return <div className="flex justify-center p-8 text-sm text-gray-500">Loading...</div>;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Properties"
        count={pgs?.length}
        subtitle="Every property you run, with its beds and address."
        action={
          // Only owners can add a property — the API refuses anyone else,
          // and a button that always 403s is worse than no button.
          user?.role === 'OWNER' && (
            <button onClick={handleCreate} className="btn btn-primary btn-stack">
              + Add Property
            </button>
          )
        }
      />
      {selectedIds.length > 0 && (
        <div className="card p-3 flex items-center justify-between">
          <span className="text-sm text-gray-600">{selectedIds.length} selected</span>
          <button onClick={handleBulkDelete} className="btn btn-danger">Delete</button>
        </div>
      )}

      {/*
        The table carries an address column with no width limit, which is the
        first thing to push a row past a phone's content area; everything to
        its right then scrolls out of sight. Below `sm` the same four fields
        stack instead, address truncating on its own line.
      */}
      <ul className="card divide-y divide-gray-200 overflow-hidden sm:hidden">
        {pgs?.length === 0 ? (
          <li className="px-4 py-12 text-center text-[13.5px] text-gray-500">
            No properties yet. Create your first one.
          </li>
        ) : (
          pgs?.map((pg) => (
            <li key={pg.id} className="flex items-start gap-3 px-4 py-3.5">
              <input
                type="checkbox"
                checked={selectedIds.includes(pg.id)}
                onChange={() => handleSelectOne(pg.id)}
                aria-label={`Select ${pg.name}`}
                className="mt-2 h-4 w-4 shrink-0 rounded border-gray-300"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold leading-tight text-gray-900">
                      {pg.name}
                    </p>
                    <p className="mt-1 truncate text-[12.5px] leading-tight text-gray-500">
                      {pg.address}
                    </p>
                  </div>
                  <span className="mt-0.5 shrink-0 rounded bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700 tnum">
                    {pg.capacity} beds
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <Link to={`/pgs/${pg.id}/rooms`} className="btn btn-xs btn-quiet">Rooms</Link>
                  <button onClick={() => handleEdit(pg.id)} className="btn btn-xs btn-quiet">Edit</button>
                  <button onClick={() => handleDeleteOne(pg.id)} className="btn btn-xs btn-danger">Delete</button>
                </div>
              </div>
            </li>
          ))
        )}
      </ul>

      <div className="card overflow-hidden hidden sm:block">
        <table className="min-w-full text-sm">
          <thead><tr className="border-b border-gray-100">
            <th className="px-4 py-3 w-10"><input type="checkbox" checked={pgs?.length > 0 && selectedIds.length === pgs.length} onChange={handleSelectAll} className="rounded border-gray-300" /></th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Property</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Capacity</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Actions</th>
          </tr></thead>
          <tbody className="divide-y divide-gray-50">
            {pgs?.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-12 text-center text-sm text-gray-500">No properties yet. Create your first one.</td></tr>
            ) : pgs?.map(pg => (
              <tr key={pg.id} className={`transition ${selectedIds.includes(pg.id) ? 'bg-brand text-white [&_td]:text-white [&_td_*]:text-white [&_input]:border-white' : 'hover:bg-gray-50'}`}>
                <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.includes(pg.id)} onChange={() => handleSelectOne(pg.id)} className="rounded border-gray-300" /></td>
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-900">{pg.name}</div>
                  <div className="text-xs text-gray-500 truncate max-w-[300px]">{pg.address}</div>
                </td>
                <td className="px-4 py-3"><span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded">{pg.capacity} beds</span></td>
                <td className="px-4 py-3 text-right space-x-2">
                  <Link to={`/pgs/${pg.id}/rooms`} className="px-3 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-900 rounded-md text-xs font-semibold transition-colors">Rooms</Link>
                  <button onClick={() => handleEdit(pg.id)} className="btn btn-xs btn-quiet">Edit</button>
                  <button onClick={() => handleDeleteOne(pg.id)} className="btn btn-xs btn-danger">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmModal isOpen={confirmModal.isOpen} title={confirmModal.title} message={confirmModal.message} onConfirm={() => { confirmModal.action?.(); setConfirmModal({ ...confirmModal, isOpen: false }); }} onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })} />
      <PGForm isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} pgId={editingPgId} />
    </div>
  );
};

export default PGList;
