import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal';
import PageHeader from '../../components/PageHeader';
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
      <PageHeader
        title="Residents"
        count={residents?.length}
        subtitle="Everyone currently living across your properties."
        action={
          <button onClick={handleCreate} className="btn btn-primary btn-stack">
            + Add Resident
          </button>
        }
      />

      <div className="card p-3 flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="relative flex-1 w-full max-w-sm">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>
          <input type="text" placeholder="Search by name or phone..." className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-gray-900 focus:border-gray-900 transition" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {selectedIds.length > 0 && (
          <button onClick={handleBulkDelete} className="btn btn-danger">Delete ({selectedIds.length})</button>
        )}
      </div>

      {/*
        Two renderings of the same rows, not one squeezed table.
        Six columns of resident data do not fit a 288px content area: the
        name wrapped mid-word, the phone number clipped at the card edge and
        Room/Status/Actions were simply off-screen. Rather than shrink the
        type or make people drag a table sideways, below `sm` each row becomes
        a stack that carries the same information in reading order.
      */}
      <ul className="card divide-y divide-gray-200 overflow-hidden sm:hidden">
        {residents?.length === 0 ? (
          <li className="px-4 py-12 text-center text-[13.5px] text-gray-500">No residents found.</li>
        ) : (
          residents?.map((r) => (
            <li key={r.id} className="flex items-start gap-3 bg-white px-4 py-3.5">
              <input
                type="checkbox"
                checked={selectedIds.includes(r.id)}
                onChange={() => handleSelectOne(r.id)}
                aria-label={`Select ${r.name}`}
                className="mt-2 h-4 w-4 shrink-0 rounded border-gray-300"
              />
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gray-900 text-[11.5px] font-semibold text-white">
                {r.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold leading-tight text-gray-900">
                      {r.name}
                    </p>
                    <p className="mt-1 truncate text-[13px] leading-tight text-gray-600 tnum">
                      {r.phone}
                    </p>
                    <p className="mt-1 truncate text-[12.5px] leading-tight text-gray-500">
                      {r.room_details?.pg?.name || 'No property'}
                      {r.room_details?.room_number ? ` · Room ${r.room_details.room_number}` : ''}
                    </p>
                  </div>
                  <span
                    className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      r.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {r.status === 'ACTIVE' ? 'Active' : r.status.toLowerCase()}
                  </span>
                </div>
                <div className="mt-2.5 flex gap-1.5">
                  <button onClick={() => handleEdit(r.id)} className="btn btn-xs btn-quiet">Edit</button>
                  <button onClick={() => handleDeleteOne(r.id)} className="btn btn-xs btn-danger">Delete</button>
                </div>
              </div>
            </li>
          ))
        )}
      </ul>

      <div className="card overflow-hidden hidden sm:block">
        <table className="min-w-full text-sm">
          <thead><tr className="border-b border-gray-100">
            <th className="px-4 py-3 w-10"><input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} className="rounded border-gray-300" /></th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Resident</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Contact</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Room</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Status</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Actions</th>
          </tr></thead>
          <tbody className="divide-y divide-gray-50">
            {residents?.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-gray-500">No residents found.</td></tr>
            ) : residents?.map(r => (
              <tr key={r.id} className="hover:bg-gray-50 transition">
                <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.includes(r.id)} onChange={() => handleSelectOne(r.id)} className="rounded border-gray-300" /></td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-gray-900 flex items-center justify-center text-xs font-semibold text-white">{r.name.charAt(0).toUpperCase()}</div>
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
                  <button onClick={() => handleEdit(r.id)} className="btn btn-xs btn-quiet">Edit</button>
                  <button onClick={() => handleDeleteOne(r.id)} className="btn btn-xs btn-danger">Delete</button>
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
