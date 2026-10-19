import type { ReactNode } from "react";

/**
 * A section's label in the rail (columns 1 and 2 on desktop, sticky while
 * the section is on screen). On phones and tablets it becomes a heading row
 * above the section.
 */
export function Rail({ title, meta, children }: { title: ReactNode; meta?: ReactNode; children?: ReactNode }) {
  return (
    <div className="kf-rail">
      <h2 className="kf-rail-t">{title}</h2>
      {meta && <span className="kf-mu">{meta}</span>}
      {children}
    </div>
  );
}
