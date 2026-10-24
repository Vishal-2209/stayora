import { create } from 'zustand';

/**
 * The single place an upgrade gets asked for.
 *
 * A locked plan can surface at three different depths: an item in the rail, a
 * route someone pasted into the address bar, and an endpoint the backend
 * rejects with 402 while a page is already on screen. Handling those three
 * separately produced three different failure looks, and two of them were an
 * error message blaming the user for a configuration they never touched
 * ("make sure consumption rules are set up").
 *
 * They all land here instead, so one dialog does the explaining and the page
 * underneath never pretends something is broken.
 *
 * A dismissal is remembered briefly so the same page asks once. Without that,
 * the requests one screen fires together (or the retries behind them) each
 * arrived as their own popup, and the user had to cancel several in a row
 * before the screen settled. The key is the plan plus the page, so declining
 * inventory here does not silence menus, and pressing the same thing again a
 * moment later still gets heard once the window has passed.
 */
const COOLDOWN_MS = 2000;

const usePlanGateStore = create((set, get) => ({
  isOpen: false,
  minPlan: 'STANDARD',
  feature: '',
  scope: '',
  refusedKey: null,
  refusedAt: 0,

  /**
   * @param {{minPlan?: 'STANDARD'|'PREMIUM', feature?: string, scope?: string}} opts
   *   `feature` is only ever a name the caller already showed the user
   *   ("Inventory", "Analytics"); it is never assembled from a URL.
   *   `scope` is the page the ask belongs to, used only to group repeat
   *   asks: it is never shown to anyone.
   */
  open: ({ minPlan = 'STANDARD', feature = '', scope = '' } = {}) => {
    const state = get();
    // Already on screen: a later failure is the same question, not a new one.
    if (state.isOpen) return;

    const key = `${minPlan}|${scope}`;
    if (state.refusedKey === key && Date.now() - state.refusedAt < COOLDOWN_MS) {
      return;
    }

    set({ isOpen: true, minPlan, feature, scope });
  },

  close: () =>
    set((state) => ({
      isOpen: false,
      refusedKey: `${state.minPlan}|${state.scope}`,
      refusedAt: Date.now(),
    })),
}));

export default usePlanGateStore;
