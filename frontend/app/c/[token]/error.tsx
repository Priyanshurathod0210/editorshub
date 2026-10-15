"use client";

import { ErrorPanel } from "@/components/error-panel";

export default function PortalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ErrorPanel error={error} retry={retry} home="." boundary="portal" />;
}
