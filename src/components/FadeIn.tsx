import type { CSSProperties, ReactNode } from "react";

/**
 * CSS-only entrance reveal (server component — zero client JS).
 * Content is present in the server HTML and animates as soon as it paints,
 * instead of staying hidden until React hydrates.
 */
export default function FadeIn({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const style: CSSProperties | undefined = delay
    ? { animationDelay: `${delay}ms` }
    : undefined;
  return (
    <div className={`fade-in ${className}`.trim()} style={style}>
      {children}
    </div>
  );
}
