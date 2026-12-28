/** The few numbers a section opens with, set like the home page's sample total. */
export default function Figures({ items }: { items: { label: string; value: string; note?: string }[] }) {
  return (
    <dl className="s-figures">
      {items.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>
            <strong>{f.value}</strong>
            {f.note && <span className="s-dim">{f.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
