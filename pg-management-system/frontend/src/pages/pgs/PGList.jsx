import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal';

const PGList = () => {
  const queryClient = useQueryClient();
  const [selectedIds, setSelectedIds] = useState([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });

  const { data: pgs, isLoading } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/pgs/${id}/`),
    onSuccess: () => queryClient.invalidateQueries(['pgs'])
  });

  const handleSelectAll = (e) => {
    if (e.target.checked && pgs) {
      setSelectedIds(pgs.map(p => p.id));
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
      title: 'Bulk Delete PGs',
      message: `Are you sure you want to delete ${selectedIds.length} PGs? This action cannot be undone.`,
      action: async () => {
        setIsDeleting(true);
        try {
          await Promise.all(selectedIds.map(id => api.delete(`/pgs/${id}/`)));
          setSelectedIds([]);
          queryClient.invalidateQueries(['pgs']);
          toast.success(`${selectedIds.length} PGs deleted successfully.`);
        } catch (error) {
          console.error('Error deleting PGs:', error);
          toast.error('Failed to delete some PGs.');
        } finally {
          setIsDeleting(false);
        }
      }
    });
  };

  const handleDeleteOne = (id) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete PG',
      message: 'Are you sure you want to delete this PG? This action cannot be undone.',
      action: () => {
        deleteMutation.mutate(id, {
          onSuccess: () => toast.success('PG deleted successfully.'),
          onError: () => toast.error('Failed to delete PG.')
        });
      }
    });
  };

  if (isLoading) return <div className="flex justify-center p-8"><span className="text-gray-500 font-medium">Loading PGs...</span></div>;

  const isAllSelected = pgs?.length > 0 && selectedIds.length === pgs.length;
  const hasSelected = selectedIds.length > 0;

  return (
    <div className="space-y-6 relative">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">PG Management</h2>
        <Link to="/pgs/new" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg shadow-sm hover:bg-indigo-700 transition-colors font-medium">Add New PG</Link>
      </div>

      {hasSelected && (
        <div className="flex justify-between items-center bg-white p-4 rounded-xl subtle-shadow border border-gray-100 animate-fade-in-up">
          <span className="text-sm font-medium text-gray-600">{selectedIds.length} selected</span>
          <button 
            onClick={handleBulkDelete}
            disabled={isDeleting}
            className="bg-red-50 text-red-600 px-4 py-2 rounded-lg font-medium hover:bg-red-100 hover:text-red-700 transition-colors flex items-center space-x-2 border border-red-200 disabled:opacity-50"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            <span>{isDeleting ? 'Deleting...' : 'Delete Selected'}</span>
          </button>
        </div>
      )}

      <div className="bg-white shadow-sm rounded-xl overflow-hidden border border-gray-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50/50">
            <tr>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-12">
                <input 
                  type="checkbox" 
                  checked={isAllSelected}
                  onChange={handleSelectAll}
                  className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500 cursor-pointer"
                />
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">PG Info</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Capacity</th>
              <th className="px-6 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-100">
            {pgs?.length === 0 ? (
              <tr>
                <td colSpan="4" className="px-6 py-12 text-center text-gray-500">
                  <div className="flex flex-col items-center justify-center">
                    <svg className="w-12 h-12 text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg>
                    <p className="text-lg font-medium text-gray-900">No PGs found</p>
                    <p className="text-sm">Get started by adding your first PG.</p>
                  </div>
                </td>
              </tr>
            ) : (
              pgs?.map(pg => (
                <tr key={pg.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.includes(pg.id) ? 'bg-indigo-50/30' : ''}`}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input 
                      type="checkbox" 
                      checked={selectedIds.includes(pg.id)}
                      onChange={() => handleSelectOne(pg.id)}
                      className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500 cursor-pointer"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center">
                      <div className="h-10 w-10 flex-shrink-0 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-semibold text-gray-900">{pg.name}</div>
                        <div className="text-sm text-gray-500 truncate max-w-xs">{pg.address}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="px-2.5 py-1 inline-flex text-xs leading-5 font-bold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                      {pg.capacity} beds
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <Link to={`/pgs/${pg.id}/rooms`} className="text-indigo-600 hover:text-indigo-900 mr-4 font-semibold">Rooms</Link>
                    <Link to={`/pgs/${pg.id}/edit`} className="text-blue-600 hover:text-blue-900 mr-4 font-semibold">Edit</Link>
                    <button onClick={() => handleDeleteOne(pg.id)} className="text-red-500 hover:text-red-700 font-semibold">Delete</button>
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
    </div>
  );
};
export default PGList;
