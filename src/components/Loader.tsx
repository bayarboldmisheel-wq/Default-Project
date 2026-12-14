export function Spinner({ size = 20 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function PageLoader({ label = 'Ачаалж байна…' }: { label?: string }) {
  return (
    <div className="page-loader" role="status">
      <Spinner size={30} />
      <span>{label}</span>
    </div>
  );
}

export function InlineLoader({ label = 'Ачаалж байна…' }: { label?: string }) {
  return (
    <span className="inline-loader">
      <Spinner size={16} /> {label}
    </span>
  );
}
