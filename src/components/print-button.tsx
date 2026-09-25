"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-secondary w-full">
      Print or save PDF
    </button>
  );
}
