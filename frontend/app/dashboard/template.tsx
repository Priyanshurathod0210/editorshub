/**
 * Re-mounts on every dashboard screen change, so each screen enters with the
 * same short "shutter" reveal (CSS only; see .dash-enter in dashboard.css).
 */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="dash-enter">{children}</div>;
}
