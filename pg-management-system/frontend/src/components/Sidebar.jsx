import { Link, useLocation } from 'react-router-dom';
import useAuthStore from '../store/useAuthStore';
import useLayoutStore from '../store/useLayoutStore';

const Sidebar = () => {
  const { user } = useAuthStore();
  const location = useLocation();
  const { isMobileSidebarOpen, closeMobileSidebar } = useLayoutStore();

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', roles: ['OWNER', 'CHEF', 'MANAGER'] },
    { name: 'PGs', path: '/pgs', roles: ['OWNER', 'MANAGER'] },
    { name: 'Residents', path: '/residents', roles: ['OWNER', 'MANAGER'] },
    { name: 'Attendance', path: '/attendance', roles: ['OWNER', 'MANAGER'] },
    { name: 'Menu', path: '/menus', roles: ['OWNER', 'CHEF', 'MANAGER'] },
    { name: 'Chef Dashboard', path: '/chef-dashboard', roles: ['OWNER', 'CHEF'] },
    { name: 'Inventory', path: '/inventory/dashboard', roles: ['OWNER', 'CHEF'] },
    { name: 'Analytics', path: '/analytics', roles: ['OWNER'] },
    { name: 'Billing', path: '/billing', roles: ['OWNER', 'MANAGER'] },
    { name: 'Staff Management', path: '/staff', roles: ['OWNER'] },
  ];

  const allowedItems = navItems.filter(item => user && item.roles.includes(user.role));

  return (
    <>
      {/* Mobile overlay */}
      {isMobileSidebarOpen && (
        <div 
          className="fixed inset-0 bg-gray-900/50 z-20 md:hidden transition-opacity backdrop-blur-sm"
          onClick={closeMobileSidebar}
        />
      )}

      {/* Sidebar container */}
      <div className={`fixed inset-y-0 left-0 transform ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:relative md:translate-x-0 z-30 w-64 bg-white shadow-lg md:shadow-sm flex flex-col border-r border-gray-200 transition-transform duration-300 ease-in-out`}>
        <div className="p-6 md:p-8 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-indigo-600 tracking-tight">
            PGPulse
          </h1>
          <button 
            onClick={closeMobileSidebar}
            className="md:hidden p-2 -mr-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>
      <nav className="flex-1 mt-4 px-4 space-y-1 overflow-y-auto">
        {allowedItems.map((item) => {
          const isActive = location.pathname.startsWith(item.path);
          return (
            <Link
              key={item.name}
              to={item.path}
              onClick={closeMobileSidebar}
              className={`block px-4 py-2.5 rounded-lg transition-colors font-medium ${
                isActive 
                  ? 'bg-indigo-50 text-indigo-700' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-indigo-600'
              }`}
            >
              {item.name}
            </Link>
          );
        })}
      </nav>
      </div>
    </>
  );
};

export default Sidebar;
