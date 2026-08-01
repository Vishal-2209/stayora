import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import ConfirmModal from '../components/ConfirmModal';
import api from '../services/api';
import useAuthStore from '../store/useAuthStore';
import MenuFormModal from './MenuFormModal';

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
  { 
    value: 'BREAKFAST', 
    label: 'Breakfast', 
    color: 'bg-orange-50 text-orange-700 border-orange-200',
    iconColor: 'text-orange-500',
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
  },
  { 
    value: 'LUNCH', 
    label: 'Lunch', 
    color: 'bg-sky-50 text-sky-700 border-sky-200',
    iconColor: 'text-sky-500',
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
  },
  { 
    value: 'DINNER', 
    label: 'Dinner', 
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    iconColor: 'text-indigo-500',
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
  }
];

const MenuListPage = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const isWriteAllowed = ['OWNER', 'MANAGER'].includes(user?.role);
  const [selectedPg, setSelectedPg] = useState('');

  // Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMenuId, setEditingMenuId] = useState(null);
  const [formDefaultDay, setFormDefaultDay] = useState('');
  const [formDefaultMeal, setFormDefaultMeal] = useState('');

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  useEffect(() => {
    if (pgs && pgs.length > 0 && !selectedPg) {
      setTimeout(() => setSelectedPg(pgs[0].id.toString()), 0);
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

  const handleCreate = (day = '', meal = '') => {
    setEditingMenuId(null);
    setFormDefaultDay(day);
    setFormDefaultMeal(meal);
    setIsFormOpen(true);
  };

  const handleEdit = (id) => {
    setEditingMenuId(id);
    setIsFormOpen(true);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">Weekly Menu Dashboard</h2>
          <p className="text-sm font-medium text-gray-500 mt-1">Manage food schedules and items for each day of the week.</p>
        </div>
        {isWriteAllowed && (
          <button
            onClick={() => handleCreate()}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 rounded-lg shadow-sm transition duration-150 ease-in-out flex items-center"
          >
            <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            Create Menu
          </button>
        )}
      </div>

      <div className="card p-5 max-w-md">
        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Select PG Accommodation</label>
        <select
          value={selectedPg}
          onChange={(e) => setSelectedPg(e.target.value)}
          className="w-full bg-gray-50 border border-gray-200 text-gray-900 text-sm font-medium rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 p-2.5 transition-colors cursor-pointer"
        >
          <option value="" disabled>-- Select PG --</option>
          {pgs?.map(pg => (
            <option key={pg.id} value={pg.id}>{pg.name}</option>
          ))}
        </select>
      </div>

      {selectedPg ? (
        isLoading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {DAYS_OF_WEEK.map((day) => (
              <div
                key={day.value}
                className="bg-white rounded-2xl shadow-sm border border-gray-100 p-0 flex flex-col hover:shadow-md transition-shadow duration-300 overflow-hidden"
              >
                <div className="bg-gray-50/80 px-5 py-3 border-b border-gray-100 flex items-center justify-between">
                  <h3 className="text-base font-bold text-gray-900">{day.label}</h3>
                </div>
                
                <div className="p-5 flex-1 flex flex-col gap-4">
                  {MEAL_TYPES.map((meal) => {
                    const menu = menus?.find(
                      (m) => m.day_of_week === day.value && m.meal_type === meal.value
                    );

                    return (
                      <div key={meal.value} className="flex flex-col gap-2.5 pb-4 last:pb-0 border-b border-gray-50 last:border-0">
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-1.5">
                            <svg className={`w-4 h-4 ${meal.iconColor}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              {meal.icon}
                            </svg>
                            <span className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                              {meal.label}
                            </span>
                          </div>
                          
                          {menu ? (
                            isWriteAllowed && (
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleEdit(menu.id)}
                                  className="text-gray-400 hover:text-indigo-600 transition-colors p-1"
                                  title="Edit Menu"
                                >
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" /></svg>
                                </button>
                                <button
                                  onClick={() => handleDelete(menu.id)}
                                  className="text-gray-400 hover:text-red-600 transition-colors p-1"
                                  title="Delete Menu"
                                >
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                                </button>
                              </div>
                            )
                          ) : (
                            isWriteAllowed && (
                              <button
                                onClick={() => handleCreate(day.value, meal.value)}
                                className="text-gray-400 hover:text-indigo-600 transition-colors bg-gray-50 hover:bg-indigo-50 p-1.5 rounded-md"
                                title="Add Menu"
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
                              </button>
                            )
                          )}
                        </div>
                        
                        {menu && menu.items && menu.items.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 mt-0.5">
                            {menu.items.map((item) => (
                              <span
                                key={item.id}
                                className={`text-xs font-semibold px-2 py-1 rounded-md border ${meal.color}`}
                              >
                                {item.item_name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 mt-0.5 py-1.5 px-3 rounded-md bg-gray-50 border border-gray-200 border-dashed">
                            <span className="text-[11px] text-gray-400 font-medium tracking-wide uppercase">No items</span>
                          </div>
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

      <MenuFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        menuId={editingMenuId}
        initialPgId={selectedPg}
        initialDay={formDefaultDay}
        initialMealType={formDefaultMeal}
      />
    </div>
  );
};

export default MenuListPage;
