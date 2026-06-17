import { Link, useLocation } from 'react-router-dom';
import useAuthStore from '../store/useAuthStore';

const Sidebar = () => {
  const { user } = useAuthStore();
  const location = useLocation();

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', roles: ['OWNER', 'CHEF', 'MANAGER'] },
    { name: 'PGs', path: '/pgs', roles: ['OWNER', 'MANAGER'] },
    { name: 'Residents', path: '/residents', roles: ['OWNER', 'MANAGER'] },
    { name: 'Attendance', path: '/attendance', roles: ['OWNER', 'MANAGER'] },
    { name: 'Meals', path: '/meals', roles: ['OWNER', 'CHEF', 'MANAGER'] },
    { name: 'Menu', path: '/menus', roles: ['OWNER', 'CHEF', 'MANAGER'] },
    { name: 'Chef Dashboard', path: '/chef-dashboard', roles: ['OWNER', 'CHEF'] },
    { name: 'Inventory', path: '/inventory/dashboard', roles: ['OWNER', 'CHEF'] },
    { name: 'Analytics', path: '/analytics', roles: ['OWNER'] },
    { name: 'Billing', path: '/billing', roles: ['OWNER', 'MANAGER'] },
  ];

  const allowedItems = navItems.filter(item => user && item.roles.includes(user.role));

  return (
    <div className="w-64 bg-white shadow-md">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-indigo-600">PGPulse</h1>
      </div>
      <nav className="mt-6">
        {allowedItems.map((item) => (
          <Link
            key={item.name}
            to={item.path}
            className={`block px-6 py-3 text-gray-600 hover:bg-indigo-50 hover:text-indigo-600 ${
              location.pathname.startsWith(item.path) ? 'bg-indigo-50 text-indigo-600 border-r-4 border-indigo-600' : ''
            }`}
          >
            {item.name}
          </Link>
        ))}
      </nav>
    </div>
  );
};

export default Sidebar;
