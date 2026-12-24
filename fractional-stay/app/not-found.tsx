import Link from "next/link";
import { Clock } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-4 text-center">
      <div className="relative z-10">
        <div className="w-16 h-16 rounded-2xl bg-fs-primary text-white flex items-center justify-center mx-auto mb-6 shadow-[0_6px_20px_rgba(232,54,99,0.3)]">
          <Clock size={28} className="text-white" />
        </div>
        <h1 className="text-6xl font-bold gradient-text mb-4">404</h1>
        <h2 className="text-xl font-semibold mb-3">Page not found</h2>
        <p className="text-[var(--color-text-muted)] mb-8 max-w-sm">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link href="/" className="btn-primary">Back to Home</Link>
      </div>
    </div>
  );
}
