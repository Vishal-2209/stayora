import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import ConfirmModal from '../components/ConfirmModal';
import api from '../services/api';
import useAuthStore from '../store/useAuthStore';

const DAYS_OF_WEEK = [
  { value: 'MONDAY', label: 'Monday' },
  { value: 'TUESDAY', label: 'Tuesday' },
  { value: 'WEDNESDAY', label: 'Wednesday' },
  { value: 'THURSDAY', label: 'Thursday' },
  { value: 'FRIDAY', label: 'Friday' },
  { value: 'SATURDAY', label: 'Saturday' },
  { value: 'SUNDAY', label: 'Sunday' }
];

const MEAL_TYPES = [
  { value: 'BREAKFAST', label: 'Breakfast', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'LUNCH', label: 'Lunch', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { value: 'DINNER', label: 'Dinner', color: 'bg-indigo-50 text-indigo-800 border-indigo-200' }
];

const MenuListPage = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const isOwner = user?.role === 'OWNER';
  const isWriteAllowed = ['OWNER', 'MANAGER'].includes(user?.role);
  const [selectedPg, setSelectedPg] = useState('');

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  useEffect(() => {
    if (pgs && pgs.length > 0 && !selectedPg) {
      setSelectedPg(pgs[0].id.toString());
    }
  }, [pgs, selectedPg]);

  const { data: menus, isLoading } = useQuery({
    queryKey: ['menus', selectedPg],
    queryFn: () => api.get(`/menus/?pg=${selectedPg}`).then(res => res.data),
    enabled: !!selectedPg
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/menus/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries(['menus', selectedPg]);
    }
  });

  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });

  const handleDelete = (id) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Menu Slot',
      message: 'Are you sure you want to delete this menu slot? This action cannot be undone.',
      action: () => {
        deleteMutation.mutate(id, {
          onSuccess: () => toast.success('Menu slot deleted successfully.'),
          onError: () => toast.error('Failed to delete menu slot.')
        });
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Weekly Menu Dashboard</h2>
          <p className="text-gray-500 mt-1">Manage food schedules and items for each day of the week.</p>
        </div>
        {isWriteAllowed && (
          <Link
            to={`/menus/new?pg=${selectedPg}`}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-5 py-2.5 rounded-lg shadow-sm transition duration-150 ease-in-out flex items-center"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            Create Menu
          </Link>
        )}
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 max-w-md">
        <label className="block text-sm font-semibold text-gray-700 mb-2">Select PG Accommodation</label>
        <select
          value={selectedPg}
          onChange={(e) => setSelectedPg(e.target.value)}
          className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
        >
          <option value="" disabled>-- Select PG --</option>
          {pgs?.map(pg => (
            <option key={pg.id} value={pg.id}>{pg.name}</option>
          ))}
        </select>
      </div>

      {selectedPg ? (
        isLoading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {DAYS_OF_WEEK.map((day) => (
              <div
                key={day.value}
                className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col space-y-4 hover:shadow-md transition duration-200"
              >
                <div className="border-b border-gray-100 pb-2">
                  <h3 className="text-xl font-bold text-gray-900">{day.label}</h3>
                </div>
                
                <div className="flex-1 space-y-4">
                  {MEAL_TYPES.map((meal) => {
                    const menu = menus?.find(
                      (m) => m.day_of_week === day.value && m.meal_type === meal.value
                    );

                    return (
                      <div key={meal.value} className="space-y-1 bg-gray-50/50 p-3 rounded-lg border border-gray-100">
                        <div className="flex justify-between items-center">
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${meal.color}`}>
                            {meal.label}
                          </span>
                          {menu ? (
                            isWriteAllowed && (
                              <div className="flex space-x-2">
                                <Link
                                  to={`/menus/${menu.id}/edit`}
                                  className="text-indigo-600 hover:text-indigo-900 text-xs font-medium"
                                >
                                  Edit
                                </Link>
                                <button
                                  onClick={() => handleDelete(menu.id)}
                                  className="text-red-600 hover:text-red-900 text-xs font-medium"
                                >
                                  Delete
                                </button>
                              </div>
                            )
                          ) : (
                            isWriteAllowed ? (
                              <Link
                                to={`/menus/new?pg=${selectedPg}&day=${day.value}&meal_type=${meal.value}`}
                                className="text-gray-400 hover:text-indigo-600 text-xs font-medium flex items-center"
                              >
                                + Add Menu
                              </Link>
                            ) : (
                              <span className="text-gray-400 text-xs italic">Not scheduled</span>
                            )
                          )}
                        </div>
                        {menu && menu.items && menu.items.length > 0 ? (
                          <div className="pt-2">
                            <div className="flex flex-wrap gap-1">
                              {menu.items.map((item) => (
                                <span
                                  key={item.id}
                                  className="text-xs bg-white text-gray-700 px-2 py-1 rounded border border-gray-200"
                                >
                                  {item.item_name}
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-gray-400 italic pt-1 pl-1">No items defined</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-800 text-sm">
          Please select a PG from the selector above to manage menus.
        </div>
      )}
      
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

export default MenuListPage;
