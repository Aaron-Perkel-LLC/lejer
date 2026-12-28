"use client";

import { useMemo, useState } from "react";
import { type SortDir, type SortState, type SortValue, sortRows } from "./sort";

/** A list this short is read whole, so it gets no sort control. */
const WORTH_SORTING = 10;

/** A list's order: the rows sorted, and the picker once there are enough of them. `value` must be a stable function. */
export function useSort<T, K extends string>(rows: readonly T[], value: (row: T, key: K) => SortValue, options: readonly { label: string; key: K; dir: SortDir }[]) {
  const [at, setAt] = useState(0);
  const sort: SortState<K> = options[at];
  const sorted = useMemo(() => sortRows(rows, value, sort), [rows, value, sort]);
  const picker =
    rows.length > WORTH_SORTING ? (
      <label className="s-sort">
        <span className="s-dim">Sort by</span>
        <select className="s-input s-input-sm" value={at} onChange={(e) => setAt(Number(e.target.value))}>
          {options.map((o, i) => (
            <option key={o.label} value={i}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    ) : null;
  return { sorted, picker };
}
