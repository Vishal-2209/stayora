import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import usePlan, { PLAN_RANK } from '../hooks/usePlan';
import usePlanGateStore from '../store/usePlanGateStore';

/**
 * Stops a pasted or bookmarked URL from rendering a screen the account is
 * not entitled to.
 *
 * Without this the page mounts, fires its queries, and answers back a wall
 * of 402s; the user then sees whatever empty state each page happens to show
 * for "everything failed". Here the route hands off to the dashboard and the
 * shared dialog explains why, which is the same treatment a locked sidebar
 * item gets.
 *
 * One detail matters: `usePlan` starts on BASIC while the subscription query
 * is still in flight. Redirecting on that frame would bounce every paying
 * user to the dashboard on first paint, so the guard renders nothing until
 * the plan is actually known.
 */
const PlanRoute = ({ minPlan = 'STANDARD', feature, children }) => {
  const { rank, isLoading } = usePlan();
  const openGate = usePlanGateStore((s) => s.open);
  const location = useLocation();

  const allowed = isLoading || rank >= (PLAN_RANK[minPlan] ?? 99);

  useEffect(() => {
    if (!isLoading && !allowed) {
      openGate({ minPlan, feature, scope: location.pathname });
    }
  }, [isLoading, allowed, minPlan, feature, location.pathname, openGate]);

  if (isLoading) return null;
  if (!allowed) return <Navigate to="/dashboard" replace />;
  return children;
};

export default PlanRoute;
