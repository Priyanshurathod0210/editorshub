import type { ReactNode } from "react";
import { Glass } from "@/components/glass/glass";
import "@/app/admin/admin.css";

/**
 * The small bar that floats over a sample or preview site. Templates may be
 * light or dark underneath, so it is a dark glass capsule with its drop
 * shadow cast by a sibling: refracting glass paints nothing outside itself.
 */
export function SiteBar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pa-bar-wrap">
      <span className="pa-bar-shade" aria-hidden="true" />
      <Glass as="nav" className="pa-bar" radius="pill" bezel={14} strength={16} blur={1.2} saturate={1.6} aria-label={label}>
        {children}
      </Glass>
    </div>
  );
}
