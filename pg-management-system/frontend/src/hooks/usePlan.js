import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import useAuthStore from '../store/useAuthStore';

export const PLAN_RANK = { BASIC: 1, STANDARD: 2, PREMIUM: 3 };

const rank = (plan) => PLAN_RANK[plan] ?? 1;

/** Active + in-date subscriptions only: an expired or cancelled row is Basic. */
const isEntitled = (sub) =>
  sub?.is_active && (!sub.end_date || new Date(sub.end_date) >= new Date());

/**
 * The plan this account is actually on.
 *
 * Owners are billed per property and may have a mix, so they get the highest
 * plan they've paid for anywhere: that mirrors the backend's `scoped_pg_ids`,
 * which lets an owner into a paid module if any property they own qualifies.
 * Managers and chefs are pinned to a single property, so theirs is the answer.
 *
 * A fresh account with no subscription rows lands on BASIC, which is what the
 * free tier should feel like.
 */
export default function usePlan() {
  const user = useAuthStore((s) => s.user);

  const { data: subscriptions, isLoading } = useQuery({
    queryKey: ['subscriptions'],
    queryFn: () => api.get('/billing/subscription/').then((r) => r.data),
    enabled: !!user,
    staleTime: 30_000,
  });

  const rows = (subscriptions ?? []).filter(isEntitled);

  const plan = rows.reduce(
    (best, sub) => (rank(sub.plan) > rank(best) ? sub.plan : best),
    'BASIC'
  );

  return {
    plan,
    rank: rank(plan),
    isLoading,
    isBasic: plan === 'BASIC',
    hasStandard: rank(plan) >= PLAN_RANK.STANDARD,
    hasPremium: rank(plan) >= PLAN_RANK.PREMIUM,
    subscriptions: subscriptions ?? [],
  };
}
