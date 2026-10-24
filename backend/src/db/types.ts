// Hand-written row types mirroring supabase/migrations. Regenerate with
// `supabase gen types` once the CLI is linked to the project, if preferred.

export type BillingType = "one_time" | "retainer" | "open_tab";
export type DeliverableStatus = "draft" | "in_review" | "changes_requested" | "approved";
export type InvoiceStatus = "draft" | "issued" | "paid" | "void";
export type InvoiceKind = "one_time" | "batch" | "retainer_cycle" | "overage" | "manual";
export type OveragePolicy = "topup_invoice" | "hard_cap";
export type RolloverPolicy = "expire" | "rollover" | "unlimited";
export type CancelPolicy = "finish_cycle" | "lock_immediately";

export type EditorContent = {
  services?: { title: string; body: string }[];
  process?: { title: string; body: string }[];
  stats?: { label: string; value: string }[];
  socials?: { label: string; url: string }[];
  tools?: string[];
  showreel_url?: string;
  availability?: string;
  /** Each template's own settings, by template key; shaped and checked by frontend/templates/settings.ts. */
  templates?: Record<string, Record<string, unknown>>;
};

export type Editor = {
  id: string;
  owner_id: string;
  slug: string;
  custom_domain: string | null;
  display_name: string;
  headline: string | null;
  bio: string | null;
  location: string | null;
  contact_email: string | null;
  avatar_url: string | null;
  character_key: string;
  template_key: string;
  theme: { palette?: string; display?: string };
  content: EditorContent;
  published: boolean;
  shop_enabled: boolean;
  suspended: boolean;
  default_overage_policy: OveragePolicy;
  default_rollover_policy: RolloverPolicy;
  default_cancel_policy: CancelPolicy;
  invoice_prefix: string;
  gstin: string | null;
  business_address: string | null;
  watermark_text: string | null;
  created_at: string;
};

export type PortfolioProject = {
  id: string;
  editor_id: string;
  title: string;
  client_name: string | null;
  category: string | null;
  year: number | null;
  role: string | null;
  description: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  aspect: "16:9" | "9:16" | "1:1" | "4:5" | "2.39:1";
  featured: boolean;
  published: boolean;
  sort_order: number;
};

/** Conversion of an uploaded portfolio video (see migration 0006). */
export type MediaJob = {
  id: string;
  editor_id: string;
  project_id: string;
  source_path: string;
  source_bytes: number;
  source_name: string | null;
  status: "pending" | "processing" | "ready" | "failed";
  attempts: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

export type Testimonial = { id: string; editor_id: string; quote: string; author: string; role: string | null; published: boolean; sort_order: number };

export type Client = { id: string; editor_id: string; name: string; email: string | null; company: string | null; phone: string | null; notes: string | null; archived: boolean; created_at: string };

export type Engagement = {
  id: string;
  editor_id: string;
  client_id: string;
  title: string;
  billing_type: BillingType;
  status: "active" | "paused" | "cancelled" | "completed";
  consent_accepted_at: string | null;
  retainer_amount_paise: number | null;
  slots_per_cycle: number | null;
  overage_price_paise: number | null;
  overage_policy: OveragePolicy | null;
  rollover_policy: RolloverPolicy | null;
  cancel_policy: CancelPolicy | null;
  razorpay_plan_id: string | null;
  razorpay_subscription_id: string | null;
  subscription_status: string | null;
  cancelled_at: string | null;
  created_at: string;
};

export type RetainerCycle = {
  id: string;
  engagement_id: string;
  period_start: string;
  period_end: string;
  slots_allowed: number | null;
  slots_used: number;
  carried_over: number;
  status: "pending_payment" | "paid" | "failed" | "cancelled" | "closed";
  invoice_id: string | null;
};

export type Deliverable = {
  id: string;
  editor_id: string;
  engagement_id: string;
  client_id: string;
  title: string;
  description: string | null;
  price_paise: number;
  status: DeliverableStatus;
  current_version_id: string | null;
  approved_version_id: string | null;
  approved_at: string | null;
  retainer_cycle_id: string | null;
  awaiting_cycle: boolean;
  unlocked_at: string | null;
  unlock_reason: "invoice_paid" | "retainer" | "free" | null;
  created_at: string;
};

export type DeliverableVersion = {
  id: string;
  deliverable_id: string;
  version_number: number;
  master_path: string;
  master_bytes: number | null;
  preview_path: string | null;
  poster_path: string | null;
  processing: "pending" | "processing" | "ready" | "failed";
  processing_error: string | null;
  duration_seconds: number | null;
  notes: string | null;
  created_at: string;
};

export type Comment = {
  id: string;
  deliverable_id: string;
  version_id: string | null;
  parent_id: string | null;
  author_type: "client" | "editor";
  author_name: string;
  timestamp_seconds: number | null;
  body: string;
  resolved: boolean;
  created_at: string;
};

export type Invoice = {
  id: string;
  editor_id: string;
  client_id: string;
  engagement_id: string | null;
  number: string;
  kind: InvoiceKind;
  status: InvoiceStatus;
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  notes: string | null;
  due_at: string | null;
  issued_at: string | null;
  paid_at: string | null;
  paid_via: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  /** The client's "I've paid" note (0007). Only a note: status still changes via mark_invoice_paid. */
  client_reported_paid_at: string | null;
  client_payment_ref: string | null;
  created_at: string;
};

/** How clients pay an editor directly (0007). */
export type PayoutDetails = {
  editor_id: string;
  upi_id: string | null;
  upi_payee_name: string | null;
  upi_qr_path: string | null;
  bank_account_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  bank_name: string | null;
  updated_at: string;
};

export type InvoiceItem = { id: string; invoice_id: string; deliverable_id: string | null; description: string; amount_paise: number };

export type Product = { id: string; editor_id: string; title: string; description: string | null; price_paise: number; cover_url: string | null; file_path: string | null; published: boolean; sort_order: number; created_at: string };

export type Order = {
  id: string; editor_id: string; product_id: string; buyer_name: string | null; buyer_email: string; amount_paise: number;
  status: "created" | "paid" | "failed" | "refunded"; razorpay_order_id: string | null; download_expires_at: string | null;
  download_count: number; max_downloads: number; paid_at: string | null; created_at: string;
};

export type Plan = {
  key: "portfolio" | "studio" | "pro";
  name: string;
  price_paise: number;
  interval: "monthly" | "yearly";
  storage_gb: number;
  features: { portfolio: boolean; custom_domain: boolean; shop: boolean; client_delivery: boolean };
  razorpay_plan_id: string | null;
};

export type EditorSubscription = {
  editor_id: string;
  plan_key: Plan["key"];
  status: "trialing" | "active" | "past_due" | "cancelled" | "expired";
  trial_ends_at: string | null;
  current_period_end: string | null;
  razorpay_subscription_id: string | null;
  cancel_at_period_end: boolean;
};
