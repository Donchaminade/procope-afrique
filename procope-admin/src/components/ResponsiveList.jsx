export function MobileList({ children }) {
  return <div className="space-y-3 md:hidden">{children}</div>;
}

export function DataCard({ children }) {
  return <article className="data-card">{children}</article>;
}

export function CardMeta({ label, children }) {
  return (
    <dl className="data-card-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </dl>
  );
}

export function CardActions({ children }) {
  return <div className="data-card-actions">{children}</div>;
}
