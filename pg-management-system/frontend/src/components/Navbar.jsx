import { useLocation } from 'react-router-dom';
import useLayoutStore from '../store/useLayoutStore';

const Navbar = () => {
  const { toggleMobileSidebar } = useLayoutStore();
  const location = useLocation();

  const getPageTitle = () => {
    const p = location.pathname;
    if (p.includes('dashboard') || p.includes('chef-dashboard')) return 'Dashboard';
    if (p.includes('pgs')) return 'Properties';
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
    <header className="h-14 flex shrink-0 items-center gap-2.5 border-b border-gray-200 bg-white px-4 md:px-6">
      {/*
        Just the menu control and the page name. Identity and sign-out live in
        the rail instead: on a phone this bar is 44px of vertical budget, and
        an avatar plus a logout affordance next to the title pushed the row
        into three competing weights for no gain, since the drawer they open
        already carries the account.
      */}
      <button
        onClick={toggleMobileSidebar}
        aria-label="Open menu"
        className="-ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-md text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 md:hidden"
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
      </button>
      <h1 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-gray-900">{getPageTitle()}</h1>
    </header>
  );
};

export default Navbar;
