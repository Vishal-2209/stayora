import useAuthStore from '../store/useAuthStore';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const Navbar = () => {
  const { user, logout, refreshToken } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await api.post('/logout/', { refresh: refreshToken });
      }
    } catch (e) {
      console.error('Logout failed', e);
    } finally {
      logout();
      navigate('/login');
    }
  };

  return (
    <header className="bg-white shadow-sm flex items-center justify-between px-6 py-4">
      <div className="text-gray-800 text-lg font-semibold">
        Welcome, {user?.first_name || user?.username} ({user?.role})
      </div>
      <div>
        <button
          onClick={handleLogout}
          className="text-sm text-red-600 hover:text-red-800 font-medium"
        >
          Logout
        </button>
      </div>
    </header>
  );
};

export default Navbar;
