import useAuthStore from '../store/useAuthStore';
import { useNavigate } from 'react-router-dom';
import useLayoutStore from '../store/useLayoutStore';
import api from '../services/api';

const Navbar = () => {
  const { user, logout, refreshToken } = useAuthStore();
  const { toggleMobileSidebar } = useLayoutStore();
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
    <header className="bg-white shadow-sm flex items-center justify-between px-4 md:px-8 py-4 md:py-5 border-b border-gray-200 sticky top-0 z-10">
      <div className="flex items-center gap-3">
        <button 
          onClick={toggleMobileSidebar}
          className="md:hidden p-2 -ml-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors focus:outline-none"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"></path>
          </svg>
        </button>
        <div className="text-gray-800 text-base md:text-lg font-semibold tracking-wide flex items-center flex-wrap gap-2">
          <span>Welcome, <span className="text-indigo-600 font-bold">{user?.first_name || user?.username}</span></span>
          <span className="text-[10px] md:text-xs font-medium bg-indigo-100 text-indigo-700 px-2 py-0.5 md:py-1 rounded-full uppercase tracking-wider">{user?.role}</span>
        </div>
      </div>
      <div>
        <button
          onClick={handleLogout}
          className="text-sm text-red-600 hover:text-red-800 font-medium px-4 py-2 transition-colors rounded-md hover:bg-red-50"
        >
          Logout
        </button>
      </div>
    </header>
  );
};

export default Navbar;
