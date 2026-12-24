import { cn } from "@/lib/utils";

interface SkeletonProps { className?: string; count?: number }

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton h-4 w-full", className)} />;
}

export function HotelCardSkeleton() {
  return (
    <div className="glass p-0 overflow-hidden rounded-2xl">
      <div className="skeleton aspect-[4/3] sm:aspect-auto sm:h-52 lg:h-56 w-full rounded-none" />
      <div className="p-2.5 sm:p-4 space-y-2 sm:space-y-3">
        <Skeleton className="h-3.5 sm:h-4 w-3/4" />
        <Skeleton className="h-3 sm:h-3.5 w-1/2" />
        <div className="hidden sm:flex gap-2 pt-1">
          <Skeleton className="h-5 w-14 rounded-md" />
          <Skeleton className="h-5 w-16 rounded-md" />
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-fs-border-subtle">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="hidden sm:block h-8 w-20 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
