import useAuthStore from '../store/useAuthStore';
import { useNavigate, useLocation } from 'react-router-dom';
import useLayoutStore from '../store/useLayoutStore';
import api from '../services/api';

const Navbar = () => {
  const { user, logout, refreshToken } = useAuthStore();
  const { toggleMobileSidebar } = useLayoutStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    try {
      if (refreshToken) await api.post('/logout/', { refresh: refreshToken });
    } catch { /* silent */ }
    finally {
      logout();
      navigate('/login');
    }
  };

  const getPageTitle = () => {
    const p = location.pathname;
    if (p.includes('dashboard') || p.includes('chef-dashboard')) return 'Dashboard';
    if (p.includes('pgs')) return 'PGs';
    if (p.includes('residents')) return 'Residents';
    if (p.includes('attendance')) return 'Attendance';
    if (p.includes('menus')) return 'Menu';
    if (p.includes('inventory')) return 'Inventory';
    if (p.includes('analytics')) return 'Analytics';
    if (p.includes('billing')) return 'Billing';
    if (p.includes('staff')) return 'Staff';
    return 'Dashboard';
  };

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4 md:px-6 shrink-0">
      <div className="flex items-center gap-3">
        <button onClick={toggleMobileSidebar} className="md:hidden p-1.5 -ml-1.5 text-gray-500 hover:text-gray-900 rounded-md hover:bg-gray-100 transition">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
        </button>
        <img src="/logo.png" alt="" className="h-5 w-5 object-contain md:hidden" />
        <h1 className="text-sm font-semibold text-gray-900">{getPageTitle()}</h1>
      </div>

      <div className="flex items-center gap-3">
        <span className="hidden sm:inline text-sm text-gray-600">{user?.first_name || user?.username}</span>
        <div className="w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center text-xs font-semibold text-gray-600">
          {(user?.first_name?.[0] || user?.username?.[0] || '?').toUpperCase()}
        </div>
        <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-gray-900 font-medium px-2 py-1 rounded-md hover:bg-gray-100 transition">
          Logout
        </button>
      </div>
    </header>
  );
};

export default Navbar;
