import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas-soft">
      <header className="flex h-16 items-center px-6">
        <Link href="/">
          <Wordmark />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-24 pt-10">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  );
}
