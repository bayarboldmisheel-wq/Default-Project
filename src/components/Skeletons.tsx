export function CardSkeleton() {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <div className="skeleton skeleton-cover" />
      <div className="skeleton-body">
        <div className="skeleton skeleton-line w-70" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line w-50" />
      </div>
    </div>
  );
}

export function CardSkeletonGrid({ count = 3 }: { count?: number }) {
  return (
    <div className="card-grid" aria-label="Ачаалж байна">
      {Array.from({ length: count }).map((_, index) => (
        <CardSkeleton key={index} />
      ))}
    </div>
  );
}

export function RowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="row-skeletons" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="row-skeleton">
          <div className="skeleton skeleton-dot" />
          <div className="skeleton skeleton-line" />
        </div>
      ))}
    </div>
  );
}
