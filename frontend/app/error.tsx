"use client";

import { ErrorPanel } from "@/components/error-panel";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="min-h-screen bg-canvas-soft px-4">
      <ErrorPanel error={error} retry={retry} />
    </div>
  );
}
