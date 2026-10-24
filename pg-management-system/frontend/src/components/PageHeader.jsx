/**
 * Page title plus its one primary action.
 *
 * The pattern this replaces is a `flex justify-between` row holding an `h1`
 * and a button. On a phone that row has ~288px to split, so "Resident
 * Management" wraps onto two lines beside the button, and the button itself
 * is what pushes it there. Splitting to a column below `sm` gives the title a
 * full line and the action a full row, which is also where a thumb is.
 *
 * The action is rendered in a block that stretches on mobile and sizes to its
 * content from `sm` up, so callers can pass `.btn-stack` and get a full-width
 * button while stacked and a normal one once the header is a row.
 */
const PageHeader = ({ title, subtitle, action, count }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      <h1 className="text-[1.35rem] font-semibold leading-tight tracking-[-0.02em] text-gray-900">
        {title}
        {typeof count === 'number' && (
          <span className="ml-2 align-middle text-[13px] font-medium text-gray-500 tnum">
            {count}
          </span>
        )}
      </h1>
      {subtitle && <p className="mt-1 text-[13.5px] leading-relaxed text-gray-500">{subtitle}</p>}
    </div>
    {action && <div className="w-full shrink-0 sm:w-auto">{action}</div>}
  </div>
);

export default PageHeader;
