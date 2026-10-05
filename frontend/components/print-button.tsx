"use client";

import { Icon } from "@/components/icons/icon";

/** Opens the browser's print dialog: the invoice prints black on white, on its own. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-secondary w-full print:hidden">
      <Icon name="invoices" size={15} /> Print or save PDF
    </button>
  );
}
