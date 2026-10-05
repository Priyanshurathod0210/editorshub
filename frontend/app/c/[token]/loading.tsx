export default function Loading() {
  return (
    <div className="pt-loading" aria-busy="true" aria-label="Loading">
      <i style={{ height: 56, width: "40%" }} />
      <i style={{ height: 120 }} />
      <i style={{ height: 240 }} />
    </div>
  );
}
