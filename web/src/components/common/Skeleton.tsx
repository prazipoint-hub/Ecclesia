interface SkeletonProps {
  className?: string;
  lines?: number;
}

export function Skeleton({ className = 'h-4 w-full', lines = 1 }: SkeletonProps) {
  return (
    <div className="space-y-2" role="status" aria-label="Loading">
      {Array.from({ length: lines }).map((_, index) => (
        <div key={index} className={`skeleton ${index === lines - 1 && lines > 1 ? 'w-4/5' : ''} ${className}`} />
      ))}
      <span className="sr-only">Loading&hellip;</span>
    </div>
  );
}
