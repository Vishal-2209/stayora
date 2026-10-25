import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import api, { logApiError } from '../services/api';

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
  { value: 'BREAKFAST', label: 'Breakfast' },
  { value: 'LUNCH', label: 'Lunch' },
  { value: 'DINNER', label: 'Dinner' }
];

const EditMenuPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [pgId, setPgId] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState('');
  const [mealType, setMealType] = useState('');
  const [items, setItems] = useState([{ id: null, item_name: '' }]);
  const [errorMsg, setErrorMsg] = useState('');

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data)
  });

  const { data: menu, isLoading } = useQuery({
    queryKey: ['menu', id],
    queryFn: () => api.get(`/menus/${id}/`).then(res => res.data),
    enabled: !!id
  });

  useEffect(() => {
    if (menu) {
      setTimeout(() => {
        setPgId(menu.pg ? menu.pg.toString() : '');
        setDayOfWeek(menu.day_of_week || '');
        setMealType(menu.meal_type || '');
        if (menu.items && menu.items.length > 0) {
          setItems(menu.items.map(it => ({ id: it.id, item_name: it.item_name })));
        } else {
          setItems([{ id: null, item_name: '' }]);
        }
      }, 0);
    }
  }, [menu]);

  const updateMutation = useMutation({
    mutationFn: (data) => api.put(`/menus/${id}/`, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['menus']);
      queryClient.invalidateQueries(['menu', id]);
      navigate('/menus');
    },
    onError: (err) => {
      logApiError('edit-menu', err);
      if (err.response && err.response.data) {
        const data = err.response.data;
        if (Array.isArray(data)) {
          setErrorMsg(data.join(' '));
        } else if (typeof data === 'object') {
          const messages = Object.entries(data).map(([key, val]) => {
            const label = key === 'non_field_errors' ? '' : `${key}: `;
            return `${label}${Array.isArray(val) ? val.join(', ') : val}`;
          });
          setErrorMsg(messages.join(' '));
        } else {
          setErrorMsg(JSON.stringify(data));
        }
      } else {
        setErrorMsg('An unexpected error occurred. Please try again.');
      }
    }
  });

  const handleAddItem = () => {
    setItems([...items, { id: null, item_name: '' }]);
  };

  const handleItemChange = (index, value) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], item_name: value };
    setItems(newItems);
  };

  const handleRemoveItem = (index) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    } else {
      setItems([{ id: null, item_name: '' }]);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const filteredItems = items.map(i => ({
      id: i.id,
      item_name: i.item_name.trim()
    })).filter(i => i.item_name);

    if (filteredItems.length === 0) {
      setErrorMsg('Please add at least one menu item.');
      return;
    }

    if (!pgId || !dayOfWeek || !mealType) {
      setErrorMsg('All fields are required.');
      return;
    }

    updateMutation.mutate({
      pg: parseInt(pgId),
      day_of_week: dayOfWeek,
      meal_type: mealType,
      items: filteredItems
    });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-white p-8 shadow rounded-lg border border-gray-100">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Edit Menu Entry</h2>
        <p className="text-sm text-gray-500 mt-1">Modify the weekly menu slot and its food items.</p>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm mb-6 flex items-start">
          <svg className="w-5 h-5 text-red-500 mr-2 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Property</label>
            <select
              value={pgId}
              onChange={(e) => setPgId(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 focus:ring-brand-500 focus:border-brand-500 text-sm"
              required
            >
              <option value="" disabled>Select Property</option>
              {pgs?.map(pg => (
                <option key={pg.id} value={pg.id}>{pg.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Day of Week</label>
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 focus:ring-brand-500 focus:border-brand-500 text-sm"
              required
            >
              <option value="">Select Day</option>
              {DAYS_OF_WEEK.map(d => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Meal Type</label>
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 focus:ring-brand-500 focus:border-brand-500 text-sm"
              required
            >
              <option value="">Select Meal</option>
              {MEAL_TYPES.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-semibold text-gray-700">Food Items</label>
          {items.map((item, index) => (
            <div key={index} className="flex gap-2">
              <input
                type="text"
                value={item.item_name}
                onChange={(e) => handleItemChange(index, e.target.value)}
                placeholder="e.g. Aloo Paratha, Curd"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-500 focus:border-brand-500 text-sm"
                required
              />
              <button
                type="button"
                onClick={() => handleRemoveItem(index)}
                className="px-3 py-2 border border-gray-300 text-gray-500 hover:text-red-600 rounded-md hover:bg-gray-50"
                title="Remove Item"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          ))}
          
          <button
            type="button"
            onClick={handleAddItem}
            className="mt-2 text-brand-600 hover:text-brand-800 text-sm font-semibold flex items-center"
          >
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            Add Item
          </button>
        </div>

        <div className="flex justify-end gap-4 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={() => navigate('/menus')}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-sm font-semibold shadow-sm transition duration-150 ease-in-out disabled:opacity-50"
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditMenuPage;
