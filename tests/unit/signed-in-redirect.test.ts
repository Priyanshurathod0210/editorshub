import { describe, it, expect } from "vitest";
import { signedInDestination } from "@/lib/signed-in-redirect";

const at = (path: string) => signedInDestination(new URL(path, "https://dailie.si")).toString();

describe("signed-in visitors skip the landing and sign-in pages", () => {
  it("sends the landing page and the forms to the dashboard", () => {
    expect(at("/")).toBe("https://dailie.si/dashboard");
    expect(at("/login")).toBe("https://dailie.si/dashboard");
    expect(at("/signup")).toBe("https://dailie.si/dashboard");
  });

  it("keeps a same-site next path, query included", () => {
    expect(at("/login?next=%2Fdashboard%2Finvoices%3Fs%3Dopen")).toBe("https://dailie.si/dashboard/invoices?s=open");
    expect(at("/login?next=/admin")).toBe("https://dailie.si/admin");
  });

  it("never leaves the site or loops back to an entry page", () => {
    expect(at("/login?next=//evil.example/x")).toBe("https://dailie.si/dashboard");
    expect(at("/login?next=/\\evil.example")).toBe("https://dailie.si/dashboard");
    expect(at("/login?next=https://evil.example")).toBe("https://dailie.si/dashboard");
    expect(at("/login?next=/login")).toBe("https://dailie.si/dashboard");
    expect(at("/login?next=/")).toBe("https://dailie.si/dashboard");
  });
});
