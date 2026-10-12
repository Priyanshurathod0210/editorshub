/** Money is integer paise everywhere. These are the only conversions. */
export function formatINR(paise: number | null | undefined) {
  const n = (paise ?? 0) / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
  }).format(n);
}

/** "2,500.50" | "2500" -> 250050. Returns null for invalid input. */
export function rupeesToPaise(input: FormDataEntryValue | string | null | undefined): number | null {
  if (input == null) return null;
  const s = String(input).replace(/[,\s₹]/g, "");
  if (s === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [r, p = ""] = s.split(".");
  return Number(r) * 100 + Number((p + "00").slice(0, 2));
}

/** 150050 -> "1500.50". The plain decimal rupee amount a UPI link carries (`am`). */
export function paiseToRupeeDecimal(paise: number): string {
  if (!Number.isSafeInteger(paise) || paise < 0) throw new Error(`Bad amount in paise: ${paise}`);
  return `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, "0")}`;
}
