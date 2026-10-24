import type { Editor, PortfolioProject, Product, Testimonial } from "@backend/db/types";
import type { DisplayFace, Palette, TemplateMeta } from "./registry";
import type { Settings } from "./settings";

export type SiteData = {
  editor: Editor;
  projects: PortfolioProject[];
  testimonials: Testimonial[];
  products: Product[];
  template: TemplateMeta;
  palette: Palette;
  display: DisplayFace;
  /** The template's own settings, defaults filled in (see settings.ts). */
  settings: Settings;
  /** Prefix for internal links: "" on a subdomain/custom domain, "/s/<slug>" on the platform host. */
  base: string;
  preview?: boolean;
};

export type TemplateModule = {
  Home: (p: { site: SiteData }) => React.ReactNode;
  Project: (p: { site: SiteData; project: PortfolioProject; next: PortfolioProject | null }) => React.ReactNode;
  /** Wraps shop/product pages so they inherit the template's look. */
  Frame: (p: { site: SiteData; children: React.ReactNode; title?: string }) => React.ReactNode;
};
