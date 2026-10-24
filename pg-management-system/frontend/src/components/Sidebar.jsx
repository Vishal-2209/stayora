import { Link, useLocation, useNavigate } from 'react-router-dom';
import useAuthStore from '../store/useAuthStore';
import useLayoutStore from '../store/useLayoutStore';
import usePlanGateStore from '../store/usePlanGateStore';
import usePlan from '../hooks/usePlan';

/**
 * Nav is grouped rather than one flat list. A role only ever sees a few of
 * the groups, and empty groups are dropped, so the sidebar reads as a short
 * outline instead of fourteen undifferentiated rows.
 *
 * Colour discipline: icons are neutral grey at rest, brand blue only when
 * active, amber only for a plan lock. No per-item colour, which is what makes
 * a sidebar like this look like a template rather than a product.
 */
const navGroups = [
  {
    label: 'Overview',
    items: [
      { name: 'Dashboard', path: '/dashboard', icon: 'M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z', roles: ['OWNER', 'CHEF', 'MANAGER'] },
    ],
  },
  {
    label: 'Property',
    items: [
      { name: 'Properties', path: '/pgs', icon: 'M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21', roles: ['OWNER', 'MANAGER'] },
      { name: 'Residents', path: '/residents', icon: 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z', roles: ['OWNER', 'MANAGER'] },
      { name: 'Attendance', path: '/attendance', icon: 'M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z', roles: ['OWNER', 'MANAGER'] },
      { name: 'Staff', path: '/staff', icon: 'M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z', roles: ['OWNER'] },
    ],
  },
  {
    label: 'Kitchen',
    items: [
      { name: 'Menu', path: '/menus', icon: 'M12 8.25v-1.5m0 1.5c-1.355 0-2.697.056-4.024.166C6.845 8.51 6 9.473 6 10.608v2.513m6-4.871c1.355 0 2.697.056 4.024.166C17.155 8.51 18 9.473 18 10.608v2.513M15 8.25v-1.5m-6 1.5v-1.5m12 9.75l-1.5.75a3.354 3.354 0 01-3 0 3.354 3.354 0 00-3 0 3.354 3.354 0 01-3 0 3.354 3.354 0 00-3 0 3.354 3.354 0 01-3 0L3 16.5m15-3.379a48.474 48.474 0 00-6-.371c-2.032 0-4.034.126-6 .371m12 0c.39.049.777.102 1.163.16 1.07.16 1.837 1.094 1.837 2.175v5.169c0 .621-.504 1.125-1.125 1.125H4.125A1.125 1.125 0 013 20.625v-5.17c0-1.08.768-2.014 1.837-2.174A47.78 47.78 0 016 13.12M12.265 3.11a.375.375 0 11-.53 0L12 2.845l.265.265z', roles: ['OWNER', 'CHEF', 'MANAGER'], plan: 'STANDARD' },
      { name: 'Chef Dashboard', path: '/chef-dashboard', icon: 'M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z', roles: ['OWNER', 'CHEF'] },
      { name: 'Inventory', path: '/inventory/dashboard', icon: 'M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z', roles: ['OWNER', 'CHEF'], plan: 'STANDARD' },
    ],
  },
  {
    label: 'Business',
    items: [
      { name: 'Analytics', path: '/analytics', icon: 'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z', roles: ['OWNER'], plan: 'PREMIUM' },
      { name: 'Billing', path: '/billing', icon: 'M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z', roles: ['OWNER', 'MANAGER'] },
    ],
  },
];

const RANK = { BASIC: 1, STANDARD: 2, PREMIUM: 3 };

/** OWNER / MANAGER / CHEF are stored as enums; said out loud here. */
const titleCase = (v = '') => (v ? v.charAt(0) + v.slice(1).toLowerCase() : '');

const Sidebar = () => {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const { isMobileSidebarOpen, closeMobileSidebar } = useLayoutStore();
  const { plan } = usePlan();
  const openGate = usePlanGateStore((s) => s.open);

  const signOut = async () => {
    try {
      const { refreshToken } = useAuthStore.getState();
      if (refreshToken) {
        const { default: api } = await import('../services/api');
        await api.post('/logout/', { refresh: refreshToken });
      }
    } catch {
      /* The local session is cleared regardless; a dead refresh call must
         not be able to strand someone in a half-logged-in app. */
    } finally {
      logout();
      navigate('/login');
    }
  };

  const planRank = RANK[plan] ?? 1;
  const tierName = { BASIC: 'Free', STANDARD: 'Standard', PREMIUM: 'Premium' }[plan] ?? 'Free';

  const groups = navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => user && i.roles.includes(user.role)),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-gray-900/30 md:hidden"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-56 flex-col border-r border-gray-200 bg-white transition-transform duration-200 md:relative md:translate-x-0 ${
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand: the wordmark lockup, not an icon plus a text label beside
            it. 192px of room in a 224px rail, and the mark is 5.15:1, so
            h-7 lands it at 144px with a comfortable margin either side. */}
        <div className="flex h-14 shrink-0 items-center border-b border-gray-200 px-4">
          <img
            src="/logo-wordmark.png"
            alt="Stayora"
            width="1000"
            height="194"
            className="h-7 w-auto shrink-0"
          />
        </div>

        {/* Groups */}
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="px-3 pb-1.5 pt-5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-gray-500">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = location.pathname.startsWith(item.path);
                  const locked = item.plan && planRank < (RANK[item.plan] ?? 99);

                  // A locked row keeps its place in the rail but stops being a
                  // link: sending someone to a screen that will only refuse
                  // them wastes the navigation and makes the product feel
                  // broken. It opens the explanation and stays where it was.
                  const classes = `group flex w-full items-center gap-2.5 rounded-md px-3 py-[7px] text-left text-[13.5px] transition-colors ${
                    active
                      ? 'bg-brand font-semibold text-white shadow-sm'
                      : locked
                        ? 'text-gray-500 hover:bg-gray-100'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`;

                  const inner = (
                    <>
                      <svg
                        className={`h-[17px] w-[17px] shrink-0 ${
                          active
                            ? 'text-white'
                            : locked
                              ? 'text-gray-500'
                              : 'text-gray-500 group-hover:text-gray-600'
                        }`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={1.6}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                      </svg>
                      <span className="flex-1 truncate">{item.name}</span>
                      {/* On a solid blue active row amber sits under 2:1, so
                          the lock takes the row's own ink there and only
                          goes amber against white. */}
                      {locked && (
                        <svg
                          className={`h-3.5 w-3.5 shrink-0 ${
                            active ? 'text-white' : 'text-amber-600'
                          }`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
                          />
                        </svg>
                      )}
                    </>
                  );

                  return (
                    <li key={item.name}>
                      {locked ? (
                        <button
                          type="button"
                          onClick={() => {
                            closeMobileSidebar();
                            openGate({
                              minPlan: item.plan,
                              feature: item.name,
                              scope: item.path,
                            });
                          }}
                          title={`${item.name} needs the ${item.plan === 'PREMIUM' ? 'Premium' : 'Standard'} plan`}
                          className={classes}
                        >
                          {inner}
                        </button>
                      ) : (
                        <Link
                          to={item.path}
                          onClick={closeMobileSidebar}
                          aria-current={active ? 'page' : undefined}
                          className={classes}
                        >
                          {inner}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Account */}
        <div className="shrink-0 border-t border-gray-200 px-3 py-3">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gray-900 text-[11.5px] font-semibold text-white">
              {(user?.first_name?.[0] || user?.username?.[0] || '?').toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold leading-tight text-gray-900">
                {user?.first_name || user?.username}
              </p>
              {/* "OWNER" shouted in caps under a name reads as a system dump;
                  the rail already knows the role, it just needs saying. */}
              <p className="mt-0.5 truncate text-[12px] leading-tight text-gray-500">
                {titleCase(user?.role)}
              </p>
            </div>
          </div>
          {/* Solid, not a pale chip: a tinted plan row read as a washed-out
              placeholder next to the solid blue active item above it. */}
          <div className="mt-1.5 flex items-center justify-between rounded-md bg-gray-900 px-2.5 py-1.5">
            <span className="text-[11px] font-semibold text-white">{tierName} plan</span>
            <Link
              to="/billing"
              onClick={closeMobileSidebar}
              className="text-[11px] font-semibold text-brand-300 underline-offset-2 hover:text-white hover:underline"
            >
              {plan === 'BASIC' ? 'Upgrade' : 'Manage'}
            </Link>
          </div>

          {/* The rail is the only place the session controls live now: the
              top bar names the page and nothing else, so on a phone this
              drawer is where identity and sign-out both live. Padded to line
              up with the nav rows above rather than the chip. */}
          <button
            type="button"
            onClick={signOut}
            className="mt-1 flex w-full items-center gap-2.5 rounded-md px-3 py-[7px] text-left text-[13.5px] text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            <svg
              className="h-[17px] w-[17px] shrink-0 text-gray-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.6}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h11.25"
              />
            </svg>
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
