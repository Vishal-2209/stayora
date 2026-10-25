import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../../services/api';
import Modal from '../../components/Modal';

// The owner hands these passwords out as real logins: generate them with a
// CSPRNG (Math.random is predictable) and guarantee the class mix the
// backend's validators require — length ≥ 8, upper + lower + digit, never all
// digits — so "Generate" can never produce something the API rejects.
// Ambiguous 0/O/1/l/I are left out so a human retyping it cannot misread it.
const PW_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PW_LOWER = 'abcdefghijkmnpqrstuvwxyz';
const PW_DIGIT = '23456789';
const pwRand = (set) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
const generatePassword = () => {
  const all = PW_UPPER + PW_LOWER + PW_DIGIT;
  const chars = [pwRand(PW_UPPER), pwRand(PW_LOWER), pwRand(PW_DIGIT),
    ...Array.from({ length: 8 }, () => pwRand(all))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
};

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
  // Declared before the effect below uses them: the modal resets both when it
  // opens in create mode, and the username auto-generator depends on them too.
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [suffix] = useState(() => Math.floor(10 + Math.random() * 90));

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
        // Deferred like the edit branch above: a synchronous setState here
        // would re-render mid-effect (react-hooks/set-state-in-effect).
        setTimeout(() => {
            setFormData({
                username: '', email: '', first_name: '', last_name: '', role: 'MANAGER', pg: '', password: ''
            });
            setUsernameEdited(false);
        }, 0);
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
      const data = err.response?.data;
      // Field errors (e.g. the backend's password policy) arrive as
      // { field: [messages] } — show the first message rather than hiding a
      // perfectly good explanation behind a generic toast.
      const firstFieldMsg = data && typeof data === 'object'
        ? Object.values(data).flat().find(v => typeof v === 'string')
        : null;
      toast.error(data?.detail || firstFieldMsg || 'Failed to save staff member.');
    }
  });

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
      subtitle={isEditMode ? 'Update staff details or change their property assignment.' : 'Create a new manager or chef and generate their login credentials.'}
    >
      {isEditMode && isStaffLoading ? (
        <div className="py-12 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div>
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
                className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 p-2.5"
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
                className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 p-2.5"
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
                className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 p-2.5"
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
                className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 p-2.5"
                placeholder="john@example.com"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Assign to Property</label>
              <select
                name="pg"
                value={formData.pg}
                onChange={handleChange}
                className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 p-2.5"
              >
                <option value="">-- No Property Assigned --</option>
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
                className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 p-2.5"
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
                  className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 p-2.5"
                  placeholder={isEditMode ? "Enter new password" : "Enter temporary password"}
                  required={!isEditMode}
                />
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, password: generatePassword() }))}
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
              className="px-5 py-2.5 text-sm font-semibold text-white bg-brand-600 rounded-lg hover:bg-brand-700 transition disabled:opacity-50"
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
