"use client";

/**
 * One household or person in its list: the whole line is the button that opens it, and what
 * it opens to sits under it on the same ground. `flash` marks the row a link pointed at.
 */
export default function Row({
  id,
  open,
  onToggle,
  flash,
  title,
  sub,
  aside,
  children,
}: {
  id: string;
  open: boolean;
  onToggle: () => void;
  flash: boolean;
  title: React.ReactNode;
  sub: React.ReactNode;
  aside: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className={`s-row${flash ? " s-row-flash" : ""}`} data-row={id}>
      <button type="button" className="s-row-top" aria-expanded={open} aria-controls={open ? `${id}-details` : undefined} onClick={onToggle}>
        <span className="s-row-main">
          <span className="s-row-title">{title}</span>
          <span className="s-row-sub">{sub}</span>
        </span>
        <span className="s-row-aside">{aside}</span>
        <svg className="s-row-arrow" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.25 6 7.75l3.5-3.5" />
        </svg>
      </button>
      {open && (
        <div className="s-row-open" id={`${id}-details`}>
          {children}
        </div>
      )}
    </li>
  );
}
