import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../store/useAuthStore';
import api from '../services/api';
import usePlan from '../hooks/usePlan';

/**
 * Owner home screen.
 *
 * The shape here is deliberate, and it is mostly made of things this screen
 * does *not* do:
 *
 *   - No card per section. The default move is four rounded boxes with a
 *     border and a header inside each, which reads as a template because
 *     nothing is more important than anything else. Sections sit directly on
 *     the page and are separated by hairlines, so the hierarchy comes from
 *     space and weight rather than from framing.
 *   - No "Quick actions" list. A card of icon + label + chevron rows is
 *     decoration pretending to be navigation. The two actions an owner
 *     actually takes from here are buttons in the header.
 *   - No uppercase micro-caps over every number. One 12px sentence-case
 *     label, one number, one line of context. Nothing shouts.
 *   - No progress-bar-per-property. The bar is 3px, square-ended and sits
 *     beside the number it describes, so it reads as a data mark rather
 *     than a widget.
 *
 * The screen is also built around the exception rather than the total: an
 * owner opening the app at 9am wants to know who is missing, so "Needs
 * attention" leads and is driven by `absent_today` and per-property
 * occupancy, both free-tier fields.
 */

const quickActions = [
  {
    name: 'Add resident',
    path: '/residents/new',
    roles: ['OWNER', 'MANAGER'],
    variant: 'primary',
  },
  {
    name: 'Mark attendance',
    path: '/attendance',
    roles: ['OWNER', 'MANAGER'],
    variant: 'secondary',
  },
  {
    name: 'Chef dashboard',
    path: '/chef-dashboard',
    roles: ['CHEF'],
    variant: 'secondary',
  },
];

const meals = [
  { key: 'breakfast_attendance', label: 'Breakfast', tag: 'actual' },
  { key: 'predicted_lunch', label: 'Lunch', tag: 'forecast' },
  { key: 'predicted_dinner', label: 'Dinner', tag: 'forecast' },
];

const Section = ({ title, action, children }) => (
  <section>
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-gray-900">{title}</h2>
      {action}
    </div>
    <div className="mt-3 border-t border-gray-200">{children}</div>
  </section>
);

const Skeleton = () => (
  <div className="space-y-8">
    <div className="h-16 w-72 animate-pulse bg-gray-100" />
    <div className="grid grid-cols-2 divide-y divide-gray-200 border-y border-gray-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-20 animate-pulse px-4 py-4">
          <div className="h-3 w-20 bg-gray-100" />
          <div className="mt-3 h-7 w-16 bg-gray-100" />
        </div>
      ))}
    </div>
    <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr]">
      <div className="h-64 animate-pulse bg-gray-100" />
      <div className="h-64 animate-pulse bg-gray-100" />
    </div>
  </div>
);

const DashboardPage = () => {
  const user = useAuthStore((s) => s.user);
  const { hasPremium } = usePlan();
  const [pgId, setPgId] = useState('');

  const canOperate = ['OWNER', 'MANAGER', 'CHEF'].includes(user?.role);

  const { data: s, isLoading } = useQuery({
    queryKey: ['dashboard_summary'],
    queryFn: () => api.get('/analytics/summary/').then((r) => r.data),
    enabled: canOperate,
    staleTime: 15_000,
  });

  const { data: pgs } = useQuery({
    queryKey: ['pgs'],
    queryFn: () => api.get('/pgs/').then((r) => r.data),
    enabled: canOperate && hasPremium,
  });

  const { data: prediction } = useQuery({
    queryKey: ['meal_prediction', pgId],
    queryFn: () => api.get(`/analytics/meal-prediction/?pg_id=${pgId}`).then((r) => r.data),
    enabled: canOperate && hasPremium,
  });

  if (isLoading || !s) return <Skeleton />;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const actions = quickActions.filter((a) => a.roles.includes(user?.role));

  // The exceptions first, then the shape of the estate. Each line is an
  // owner's actual next step, not a number without a verb attached.
  const thin = s.property_stats.filter((p) => p.residents === 0);
  const quiet = s.property_stats.filter((p) => p.residents > 0 && p.occupancy < 25);
  const attention = [
    s.absent_today > 0 && {
      id: 'absent',
      dot: 'bg-amber-500',
      text:
        s.absent_today === 1
          ? "1 tenant hasn't scanned in today"
          : `${s.absent_today} tenants haven't scanned in today`,
      cta: 'Open attendance',
      to: '/attendance',
    },
    ...quiet.map((p) => ({
      id: `quiet-${p.id}`,
      dot: 'bg-brand',
      text: `${p.name} is ${p.occupancy}% full, ${p.beds - p.residents} beds empty`,
      cta: 'View property',
      to: '/pgs',
    })),
    ...thin.map((p) => ({
      id: `thin-${p.id}`,
      dot: 'bg-brand',
      text: `${p.name} has no tenants yet`,
      cta: 'Add residents',
      to: '/residents/new',
    })),
  ].filter(Boolean);

  const maxMeal = Math.max(1, ...meals.map((m) => prediction?.[m.key] ?? 0));

  const stats = [
    { label: 'Residents', value: s.residents, hint: `${s.beds_free} beds free` },
    { label: 'Occupancy', value: `${s.occupancy_rate}%`, hint: `${s.residents} of ${s.beds} beds` },
    {
      label: 'In the building',
      value: s.present_now,
      hint: `${s.entries_today} in, ${s.exits_today} out today`,
    },
    { label: 'Properties', value: s.properties, hint: `${s.rooms} rooms` },
  ];

  return (
    <div className="space-y-8 pb-14">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <p className="text-[13px] text-gray-500">
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </p>
          <h1 className="mt-1 text-[1.6rem] font-semibold leading-tight tracking-[-0.028em] text-gray-900">
            {greeting}, {user?.first_name || user?.username}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => (
            <Link
              key={a.name}
              to={a.path}
              className={a.variant === 'primary' ? 'btn btn-primary' : 'btn btn-secondary'}
            >
              {a.name}
            </Link>
          ))}
        </div>
      </header>

      {/* Hairline strip, not four boxes: the numbers relate to each other,
          so they share one row and one set of rules. */}
      <div className="grid grid-cols-2 divide-y divide-gray-200 border-y border-gray-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {stats.map((k) => (
          <div key={k.label} className="px-4 py-4 sm:px-5">
            <p className="text-[12.5px] text-gray-500">{k.label}</p>
            <p className="mt-1 text-[1.7rem] font-semibold leading-none tracking-[-0.03em] text-gray-900 tnum">
              {k.value}
            </p>
            <p className="mt-1.5 text-[12.5px] text-gray-500 tnum">{k.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-8">
          <Section
            title="Needs attention"
            action={
              <span className="text-[12.5px] text-gray-500">
                {attention.length === 0 ? 'All clear' : `${attention.length} open`}
              </span>
            }
          >
            {attention.length === 0 ? (
              <p className="py-4 text-[13.5px] text-gray-500">
                Everyone scheduled has checked in, and no property is sitting empty.
              </p>
            ) : (
              <ul className="divide-y divide-gray-200">
                {attention.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-3">
                    <span className={`h-1.5 w-1.5 shrink-0 ${a.dot}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1 text-[13.5px] text-gray-900">{a.text}</span>
                    <Link
                      to={a.to}
                      className="shrink-0 text-[12.5px] font-semibold text-brand hover:underline"
                    >
                      {a.cta}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            title="Properties"
            action={
              user?.role === 'OWNER' ? (
                <Link to="/pgs" className="text-[12.5px] font-semibold text-brand hover:underline">
                  Manage
                </Link>
              ) : null
            }
          >
            <ul className="divide-y divide-gray-200">
              {s.property_stats.map((p) => (
                <li key={p.id} className="flex items-center gap-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-medium text-gray-900">{p.name}</p>
                    <div className="mt-2 h-[3px] w-full max-w-[200px] bg-gray-200">
                      <div
                        className="h-full bg-brand transition-[width] duration-500 ease-out"
                        style={{ width: `${Math.min(100, p.occupancy)}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-[13px] text-gray-500 tnum">
                    {p.residents}/{p.beds}
                  </span>
                  <span className="w-14 text-right text-[13.5px] font-semibold text-gray-900 tnum">
                    {p.occupancy}%
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <div className="space-y-8">
          <Section
            title="Today"
            action={
              <span className="text-[12.5px] text-gray-500 tnum">
                {s.present_now} of {s.residents} inside
              </span>
            }
          >
            <ul className="divide-y divide-gray-200">
              <li className="flex items-baseline justify-between py-3">
                <span className="text-[13.5px] text-gray-600">Scanned in</span>
                <span className="text-[15px] font-semibold text-gray-900 tnum">
                  {s.entries_today}
                </span>
              </li>
              <li className="flex items-baseline justify-between py-3">
                <span className="text-[13.5px] text-gray-600">Scanned out</span>
                <span className="text-[15px] font-semibold text-gray-900 tnum">
                  {s.exits_today}
                </span>
              </li>
              <li className="flex items-baseline justify-between py-3">
                <span className="text-[13.5px] text-gray-600">Not yet seen today</span>
                <span className="text-[15px] font-semibold text-gray-900 tnum">
                  {s.absent_today}
                </span>
              </li>
            </ul>
          </Section>

          <Section
            title="Recent scans"
            action={
              <Link
                to="/attendance"
                className="text-[12.5px] font-semibold text-brand hover:underline"
              >
                All activity
              </Link>
            }
          >
            {s.recent.length === 0 ? (
              <p className="py-4 text-[13.5px] text-gray-500">No scans recorded yet today.</p>
            ) : (
              <ul className="divide-y divide-gray-200">
                {s.recent.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-2.5">
                    <span
                      className={`w-9 shrink-0 text-[12px] font-semibold ${
                        a.type === 'ENTRY' ? 'text-brand' : 'text-gray-500'
                      }`}
                    >
                      {a.type === 'ENTRY' ? 'In' : 'Out'}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] text-gray-900">
                      {a.name}
                    </span>
                    <span className="shrink-0 text-[12.5px] text-gray-500">
                      {a.room ? `Room ${a.room}` : 'Unassigned'}
                    </span>
                    <span className="w-10 shrink-0 text-right text-[12.5px] text-gray-500 tnum">
                      {a.time}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {hasPremium ? (
            <Section title="Meal forecast" action={<span className="text-[12.5px] text-gray-500">Today</span>}>
              <div className="pt-3">
                <select
                  value={pgId}
                  onChange={(e) => setPgId(e.target.value)}
                  aria-label="Filter forecast by property"
                  className="w-full cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-2 text-[13px] font-medium text-gray-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                >
                  <option value="">All properties</option>
                  {pgs?.map((pg) => (
                    <option key={pg.id} value={pg.id}>
                      {pg.name}
                    </option>
                  ))}
                </select>

                <ul className="mt-3 divide-y divide-gray-200 border-t border-gray-200">
                  {meals.map((m) => {
                    const v = prediction?.[m.key] ?? 0;
                    return (
                      <li key={m.key} className="flex items-center gap-4 py-3">
                        <span className="w-24 shrink-0 text-[13.5px] text-gray-600">
                          {m.label}
                          <span className="ml-1.5 text-[11.5px] text-gray-500">{m.tag}</span>
                        </span>
                        <span className="h-[3px] flex-1 bg-gray-200">
                          <span
                            className="block h-full bg-brand transition-[width] duration-500 ease-out"
                            style={{ width: `${Math.round((v / maxMeal) * 100)}%` }}
                          />
                        </span>
                        <span className="w-10 shrink-0 text-right text-[14px] font-semibold text-gray-900 tnum">
                          {v}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Section>
          ) : (
            /* One line, no padlock card. A full-width upgrade panel was the
               loudest thing on the screen for anyone not on Premium, which
               is backwards: the free work should be what they see. */
            <p className="border-t border-gray-200 pt-4 text-[13px] leading-relaxed text-gray-500">
              Meal forecasts, reports and CSV exports live on the{' '}
              <Link to="/billing" className="font-semibold text-brand hover:underline">
                Premium plan
              </Link>
              . Everything above stays free.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
