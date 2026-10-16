import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { QR_MAX_BYTES, encodeQr, qrCapacity, qrRowPaths, qrSvg, finderOrigins, finderPath } from "@backend/domain/qr";
import { isPayoutQrPath, parsePayout, upiPayUri } from "@backend/domain/payout";
import { paiseToRupeeDecimal } from "@backend/domain/money";

const rows = (m: boolean[][]) => m.map((r) => r.map((v) => (v ? "1" : "0")).join(""));
const sha = (m: boolean[][]) => createHash("sha256").update(rows(m).join("\n")).digest("hex");

// Reference matrices from OpenCV's QRCodeEncoder (level M, byte mode). Every
// test payload was also rendered to PNG and decoded with OpenCV's detector.
const HELLO = [
  "111111100101101111111",
  "100000100010001000001",
  "101110101111001011101",
  "101110101110101011101",
  "101110101010101011101",
  "100000101001001000001",
  "111111101010101111111",
  "000000001010000000000",
  "101111100101001111100",
  "011011010101111111101",
  "101011110110111001110",
  "101001000101110011100",
  "000101111100111000001",
  "000000001010100011001",
  "111111100001001000110",
  "100000101000010101111",
  "101110101001001100001",
  "101110101100111111000",
  "101110101100100100100",
  "100000100110110011100",
  "111111101101101010010",
];

/** Reads the 15 format bits next to the top-left finder and undoes the BCH code. */
function readFormat(m: boolean[][]) {
  const b = (x: number, y: number) => (m[y][x] ? 1 : 0);
  let bits = 0;
  const seq = [b(8, 0), b(8, 1), b(8, 2), b(8, 3), b(8, 4), b(8, 5), b(8, 7), b(8, 8), b(7, 8), b(5, 8), b(4, 8), b(3, 8), b(2, 8), b(1, 8), b(0, 8)];
  seq.forEach((v, i) => (bits |= v << i));
  const data = (bits ^ 0x5412) >>> 10;
  return { ecl: data >>> 3, mask: data & 7 };
}

describe("QR encoder", () => {
  it("matches a reference encoder bit for bit", () => {
    expect(rows(encodeQr("hello world").modules)).toEqual(HELLO);
    const upi = "upi://pay?pa=9876543210@ybl&pn=Bilal%20Khan%20Studio&am=2499.50&tn=Invoice%20INV-0123&cu=INR";
    expect(encodeQr(upi).version).toBe(6);
    expect(sha(encodeQr(upi).modules)).toBe("44a9febd967e323178b8cf7844db5d8021db82ac50c3e8fadaf8b41e995a43f1");
    const full = encodeQr("x".repeat(213));
    expect(full.version).toBe(10);
    expect(sha(full.modules)).toBe("f8a692e420006d88c10e55f6fb2f048c68ad07db0d7c3f134adf4ff3fc04aae2");
  });

  it("has the level M byte capacities of versions 1 to 10", () => {
    expect(Array.from({ length: 10 }, (_, i) => qrCapacity(i + 1))).toEqual([14, 26, 42, 62, 84, 106, 122, 152, 180, 213]);
    expect(QR_MAX_BYTES).toBe(213);
  });

  it("picks the smallest version that fits, and refuses more than version 10 holds", () => {
    for (let v = 1; v <= 10; v++) {
      expect(encodeQr("a".repeat(qrCapacity(v))).version).toBe(v);
      if (v < 10) expect(encodeQr("a".repeat(qrCapacity(v) + 1)).version).toBe(v + 1);
    }
    expect(() => encodeQr("a".repeat(214))).toThrow(/Too long/);
    // UTF-8: each of these is three bytes.
    expect(encodeQr("€".repeat(4)).version).toBe(1);
    expect(encodeQr("€".repeat(5)).version).toBe(2);
  });

  it("draws finders, timing, the dark module and correct format bits", () => {
    for (const text of ["A", "a".repeat(100), "b".repeat(200)]) {
      const c = encodeQr(text);
      const n = c.size;
      expect(n).toBe(c.version * 4 + 17);
      for (const [x0, y0] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
        for (let d = 0; d < 7; d++) {
          expect(c.modules[y0][x0 + d]).toBe(true);
          expect(c.modules[y0 + 6][x0 + d]).toBe(true);
          expect(c.modules[y0 + 3][x0 + 3]).toBe(true);
          expect(c.modules[y0 + 1][x0 + 1]).toBe(false);
        }
      }
      for (let i = 8; i < n - 8; i++) {
        expect(c.modules[6][i]).toBe(i % 2 === 0);
        expect(c.modules[i][6]).toBe(i % 2 === 0);
      }
      expect(c.modules[n - 8][8]).toBe(true);
      expect(readFormat(c.modules)).toEqual({ ecl: 0, mask: c.mask });
    }
  });

  it("chooses the mask with the lowest penalty deterministically", () => {
    const a = encodeQr("upi://pay?pa=a@ybl&pn=A&am=1.00&tn=x&cu=INR");
    const b = encodeQr("upi://pay?pa=a@ybl&pn=A&am=1.00&tn=x&cu=INR");
    expect(a).toEqual(b);
    expect(a.mask).toBeGreaterThanOrEqual(0);
    expect(a.mask).toBeLessThan(8);
  });

  it("renders the same modules as SVG paths, finders and rows kept apart", () => {
    const c = encodeQr("hello world");
    const fromPaths = Array.from({ length: c.size }, () => new Array<boolean>(c.size).fill(false));
    for (const r of qrRowPaths(c)) {
      for (const m of r.d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
        const [x, y, len] = [Number(m[1]), Number(m[2]), Number(m[3])];
        expect(y).toBe(r.y);
        for (let i = 0; i < len; i++) fromPaths[y][x + i] = true;
      }
    }
    for (const f of finderOrigins(c.size)) {
      for (let dy = 0; dy < 7; dy++) for (let dx = 0; dx < 7; dx++) fromPaths[f.y + dy][f.x + dx] = c.modules[f.y + dy][f.x + dx];
    }
    expect(fromPaths).toEqual(c.modules);
    expect(finderPath(0, 0)).toBe("M0 0h7v7h-7zM1 1h5v5h-5zM2 2h3v3h-3z");
    const svg = qrSvg("hello world");
    expect(svg).toMatch(/^<svg [^>]*viewBox="-4 -4 29 29"/);
    expect(svg.match(/fill-rule="evenodd"/g)).toHaveLength(3);
  });
});

describe("UPI links", () => {
  it("formats paise as a two-decimal rupee amount", () => {
    expect(paiseToRupeeDecimal(0)).toBe("0.00");
    expect(paiseToRupeeDecimal(5)).toBe("0.05");
    expect(paiseToRupeeDecimal(150050)).toBe("1500.50");
    expect(paiseToRupeeDecimal(1500000)).toBe("15000.00");
    expect(() => paiseToRupeeDecimal(1.5)).toThrow();
    expect(() => paiseToRupeeDecimal(-100)).toThrow();
  });

  it("builds pa, pn, am, tn and cu", () => {
    expect(upiPayUri({ upiId: "asha.edits@okicici", payeeName: "Asha Rao", amountPaise: 1500050, note: "Invoice AR-0007" })).toBe(
      "upi://pay?pa=asha.edits@okicici&pn=Asha%20Rao&am=15000.50&tn=Invoice%20AR-0007&cu=INR",
    );
    expect(upiPayUri({ upiId: "a@ybl", payeeName: "R&D (Films)", amountPaise: 100, note: "x=1" })).toBe(
      "upi://pay?pa=a@ybl&pn=R%26D%20%28Films%29&am=1.00&tn=x%3D1&cu=INR",
    );
    expect(() => upiPayUri({ upiId: "bad id", payeeName: "A", amountPaise: 1, note: "" })).toThrow();
  });

  it("puts the editor's name in pn exactly as typed, nothing added", () => {
    for (const name of ["Priyanshu Rathore", "Priyanshu", "priyanshu r."]) {
      const u = new URL(upiPayUri({ upiId: "priyanshu@slc", payeeName: name, amountPaise: 899900, note: "Invoice INV0005" }).replace("upi://", "https://x/"));
      expect(u.searchParams.get("pn")).toBe(name);
      expect(u.searchParams.get("pa")).toBe("priyanshu@slc");
    }
  });

  it("always fits one QR code, shortening the name first", () => {
    const u = upiPayUri({ upiId: "a".repeat(60) + "@okhdfcbank", payeeName: "ਨ".repeat(60), amountPaise: 9_999_999_99, note: "Invoice " + "Z".repeat(40) });
    expect(new TextEncoder().encode(u).length).toBeLessThanOrEqual(QR_MAX_BYTES);
    expect(u).toContain("am=9999999.99");
    expect(u).toContain("&tn=Invoice%20ZZZ");
    expect(encodeQr(u).version).toBeLessThanOrEqual(10);
  });
});

describe("payout details form", () => {
  const empty = { upiId: "", payeeName: "", bankAccountName: "", bankAccountNumber: "", bankIfsc: "", bankName: "" };

  it("accepts UPI only, bank only, both, or nothing", () => {
    expect(parsePayout({ ...empty, upiId: " Asha.Edits@OKICICI ", payeeName: " Asha   Rao " })).toEqual({
      upi_id: "asha.edits@okicici", upi_payee_name: "Asha Rao", bank_account_name: null, bank_account_number: null, bank_ifsc: null, bank_name: null,
    });
    expect(parsePayout({ ...empty, bankAccountName: "Asha Rao", bankAccountNumber: "5010 0123 4567 89", bankAccountNumberAgain: "50100123456789", bankIfsc: "hdfc0001234", bankName: "" })).toEqual({
      upi_id: null, upi_payee_name: null, bank_account_name: "Asha Rao", bank_account_number: "50100123456789", bank_ifsc: "HDFC0001234", bank_name: null,
    });
    expect(parsePayout(empty)).toEqual({ upi_id: null, upi_payee_name: null, bank_account_name: null, bank_account_number: null, bank_ifsc: null, bank_name: null });
  });

  it("explains what's wrong in plain words", () => {
    expect(() => parsePayout({ ...empty, upiId: "asha", payeeName: "A" })).toThrow(/yourname@okicici/);
    expect(() => parsePayout({ ...empty, upiId: "asha@", payeeName: "A" })).toThrow(/UPI ID/);
    expect(() => parsePayout({ ...empty, upiId: "asha@ok icici", payeeName: "A" })).toThrow(/UPI ID/);
    expect(() => parsePayout({ ...empty, upiId: "asha@ybl" })).toThrow(/name/);
    const bank = { ...empty, bankAccountName: "A", bankAccountNumber: "123456789", bankIfsc: "SBIN0000001" };
    expect(() => parsePayout({ ...bank, bankAccountNumber: "12345678" })).toThrow(/9 to 18 digits/);
    expect(() => parsePayout({ ...bank, bankAccountNumber: "1234567890123456789" })).toThrow(/9 to 18 digits/);
    expect(() => parsePayout({ ...bank, bankAccountNumber: "12345678a" })).toThrow(/9 to 18 digits/);
    expect(() => parsePayout({ ...bank, bankAccountNumberAgain: "123456780" })).toThrow(/don't match/);
    expect(() => parsePayout({ ...bank, bankIfsc: "SBIN1000001" })).toThrow(/IFSC/);
    expect(() => parsePayout({ ...bank, bankIfsc: "SBI0000001" })).toThrow(/IFSC/);
    expect(() => parsePayout({ ...bank, bankAccountName: "" })).toThrow(/holder/);
    expect(() => parsePayout({ ...empty, bankName: "HDFC" })).toThrow(/holder/);
  });

  it("only allows a QR image in the editor's own payout folder", () => {
    const e = "11111111-1111-1111-1111-111111111111";
    const o = "22222222-2222-2222-2222-222222222222";
    const f = "33333333-3333-3333-3333-333333333333";
    expect(isPayoutQrPath(e, `${e}/payout/${f}.png`)).toBe(true);
    expect(isPayoutQrPath(e, `${e}/payout/${f}.jpeg`)).toBe(true);
    expect(isPayoutQrPath(e, `${o}/payout/${f}.png`)).toBe(false);
    expect(isPayoutQrPath(e, `${e}/${f}/${f}.png`)).toBe(false);
    expect(isPayoutQrPath(e, `${e}/payout/../${f}.png`)).toBe(false);
    expect(isPayoutQrPath(e, `${e}/payout/${f}.mp4`)).toBe(false);
  });
});
