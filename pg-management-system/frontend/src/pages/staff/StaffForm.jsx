import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../../services/api';
import Modal from '../../components/Modal';

const StaffForm = ({ isOpen, onClose, staffId }) => {
  const isEditMode = !!staffId;
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    role: 'MANAGER',
    pg: '',
    password: ''
  });

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then(res => res.data),
    enabled: isOpen
  });

  const { data: staffMember, isLoading: isStaffLoading } = useQuery({
    queryKey: ['staff', staffId],
    queryFn: () => api.get(`/staff/${staffId}/`).then(res => res.data),
    enabled: isEditMode && isOpen
  });

  useEffect(() => {
    if (staffMember && isEditMode && isOpen) {
      setTimeout(() => {
        setFormData({
          username: staffMember.username || '',
          email: staffMember.email || '',
          first_name: staffMember.first_name || '',
          last_name: staffMember.last_name || '',
          role: staffMember.role || 'MANAGER',
          pg: staffMember.pg || '',
          password: '' 
        });
      }, 0);
    } else if (!isEditMode && isOpen) {
        setFormData({
            username: '', email: '', first_name: '', last_name: '', role: 'MANAGER', pg: '', password: ''
        });
        setUsernameEdited(false);
    }
  }, [staffMember, isEditMode, isOpen]);

  const mutation = useMutation({
    mutationFn: (data) => {
      const payload = { ...data };
      if (isEditMode && !payload.password) {
        delete payload.password; 
      }
      return isEditMode 
        ? api.put(`/staff/${staffId}/`, payload)
        : api.post('/staff/', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['staff']);
      toast.success(`Staff member ${isEditMode ? 'updated' : 'created'} successfully!`);
      onClose();
    },
    onError: (err) => {
      toast.error(err.response?.data?.detail || 'Failed to save staff member.');
    }
  });

  const [usernameEdited, setUsernameEdited] = useState(false);
  const [suffix] = useState(() => Math.floor(10 + Math.random() * 90));

  useEffect(() => {
    if (!isEditMode && !usernameEdited && isOpen) {
      const generated = `${formData.first_name.toLowerCase()}${formData.last_name.toLowerCase()}`.replace(/\s+/g, '');
      if (generated.length > 0) {
        setTimeout(() => setFormData(prev => ({ ...prev, username: `${generated}${suffix}` })), 0);
      } else {
        setTimeout(() => setFormData(prev => ({ ...prev, username: '' })), 0);
      }
    }
  }, [formData.first_name, formData.last_name, isEditMode, usernameEdited, suffix, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleUsernameChange = (e) => {
    setUsernameEdited(true);
    handleChange(e);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isEditMode && !formData.password) {
      toast.error('Password is required for new staff members.');
      return;
    }
    mutation.mutate(formData);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? 'Edit Staff Member' : 'Add New Staff Member'}
      subtitle={isEditMode ? 'Update staff details or change their PG assignment.' : 'Create a new manager or chef and generate their login credentials.'}
    >
      {isEditMode && isStaffLoading ? (
        <div className="py-12 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">First Name</label>
              <input
                type="text"
                name="first_name"
                value={formData.first_name}
                onChange={handleChange}
                className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
                placeholder="John"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Last Name</label>
              <input
                type="text"
                name="last_name"
                value={formData.last_name}
                onChange={handleChange}
                className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
                placeholder="Doe"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Username *</label>
              <input
                type="text"
                name="username"
                required
                value={formData.username}
                onChange={handleUsernameChange}
                className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
                placeholder="johndoe"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Email *</label>
              <input
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={handleChange}
                className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
                placeholder="john@example.com"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Assign to PG</label>
              <select
                name="pg"
                value={formData.pg}
                onChange={handleChange}
                className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
              >
                <option value="">-- No PG Assigned --</option>
                {pgs?.map(pg => (
                  <option key={pg.id} value={pg.id}>{pg.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Role *</label>
              <select
                name="role"
                required
                value={formData.role}
                onChange={handleChange}
                className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
              >
                <option value="MANAGER">Manager</option>
                <option value="CHEF">Chef</option>
              </select>
            </div>
            
            <div className="md:col-span-2 border-t border-gray-100 pt-5">
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Password {isEditMode ? '(Leave blank to keep current)' : '*'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2.5"
                  placeholder={isEditMode ? "Enter new password" : "Enter temporary password"}
                  required={!isEditMode}
                />
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, password: Math.random().toString(36).slice(-8) }))}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-semibold border border-gray-200 transition whitespace-nowrap"
                >
                  Generate
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Share this password with the staff member so they can log in.
              </p>
            </div>
          </div>

          <div className="pt-5 border-t border-gray-100 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
            >
              {mutation.isPending ? 'Saving...' : 'Save Staff Member'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default StaffForm;
