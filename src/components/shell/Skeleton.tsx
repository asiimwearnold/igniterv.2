import type { CSSProperties } from "react";

/** Shimmering placeholder block for content that is still loading. */
export function Skeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return <span className={`skel ${className}`.trim()} style={style} aria-hidden="true" />;
}

/** Loading placeholder matching a marketplace / rent / parts listing card. */
export function SkeletonListingCard() {
  return (
    <div className="skel-card" aria-hidden="true">
      <Skeleton className="skel-card__media" />
      <div className="skel-card__body">
        <Skeleton style={{ width: "82%", height: "14px" }} />
        <Skeleton style={{ width: "46%", height: "18px", marginTop: "8px" }} />
        <Skeleton style={{ width: "64%", height: "11px", marginTop: "8px" }} />
      </div>
    </div>
  );
}

/** A 2-up grid of listing card skeletons. */
export function SkeletonListingGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="skel-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <SkeletonListingCard key={index} />
      ))}
    </div>
  );
}

/** Stack of text lines, for detail / account sections. */
export function SkeletonLines({ lines = 3 }: { lines?: number }) {
  return (
    <div className="skel-lines" aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          style={{ width: `${92 - index * 14}%`, height: index === 0 ? "20px" : "12px" }}
        />
      ))}
    </div>
  );
}
