/** Headline numbers in one ruled strip. */
export function Figures({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="grid divide-y divide-line rounded-base border border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-baseline justify-between gap-4 px-5 py-3 sm:block sm:py-4"
        >
          <dt className="text-detail text-muted">{item.label}</dt>
          <dd className="font-display text-title font-bold text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
