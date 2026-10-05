/** While a dashboard screen streams in: a header and ruled lines that shimmer like a scrubbing timeline. */
export default function Loading() {
  return (
    <div className="dash-loading" aria-busy="true" aria-label="Loading">
      <i style={{ height: 44, width: "38%" }} />
      <i style={{ width: "56%" }} />
      <div className="dash-rule mb-6" />
      {[92, 74, 86, 64, 80].map((w, n) => (
        <i key={n} style={{ width: `${w}%`, height: 14 }} />
      ))}
    </div>
  );
}
