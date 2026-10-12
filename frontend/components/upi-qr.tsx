import type { CSSProperties } from "react";
import { QR_QUIET, encodeQr, finderOrigins, finderPath, qrRowPaths } from "@backend/domain/qr";

/**
 * A QR code drawn as SVG on the server by our own encoder. Dark modules on a
 * light plate (scanners need the contrast, so the plate stays light on the
 * dark portal), with the standard four-module quiet zone.
 *
 * The markup is structured for an entrance animation that may come later
 * (a decision is pending): the plate, the three finder squares and one path
 * per row are separate elements, each row carries its index in `--i` and
 * `data-row`, and each finder its corner in `data-finder`. Nothing animates
 * today.
 */
export function UpiQr({ value, label, className = "" }: { value: string; label: string; className?: string }) {
  const code = encodeQr(value);
  const full = code.size + QR_QUIET * 2;
  const rows = qrRowPaths(code);
  return (
    <svg
      className={`qr ${className}`}
      viewBox={`${-QR_QUIET} ${-QR_QUIET} ${full} ${full}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      data-version={code.version}
      style={{ ["--rows" as string]: rows.length } as CSSProperties}
    >
      <rect className="qr-plate" x={-QR_QUIET} y={-QR_QUIET} width={full} height={full} rx={1.5} />
      <g className="qr-finders">
        {finderOrigins(code.size).map((f) => (
          <path key={f.key} className="qr-finder" data-finder={f.key} fillRule="evenodd" d={finderPath(f.x, f.y)} />
        ))}
      </g>
      <g className="qr-rows">
        {rows.map((r, i) => (
          <path key={r.y} className="qr-row" data-row={r.y} style={{ ["--i" as string]: i } as CSSProperties} d={r.d} />
        ))}
      </g>
    </svg>
  );
}
