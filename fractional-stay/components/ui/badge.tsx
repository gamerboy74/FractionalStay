import { cn } from "@/lib/utils";
import type { BookingStatus, RoomStatus } from "@/types";

type BadgeVariant = BookingStatus | RoomStatus | "default";

const variantMap: Record<string, string> = {
  CONFIRMED:  "badge-confirmed",
  CHECKED_IN: "badge-info",
  COMPLETED:  "badge-completed",
  PENDING:    "badge-pending",
  CANCELLED:  "badge-cancelled",
  EXPIRED:    "badge-cancelled",
  NO_SHOW:    "badge-cancelled",
  available:  "badge-available",
  occupied:   "badge-occupied",
  cleaning:   "badge-cleaning",
  maintenance:"badge-cancelled",
  blocked:    "badge-cancelled",
  default:    "badge bg-neutral-100 text-neutral-700 border border-neutral-200",
};

export function Badge({ variant = "default", label, className }: { variant?: string; label: string; className?: string }) {
  return (
    <span className={cn("badge", variantMap[variant] ?? variantMap.default, className)}>
      {label}
    </span>
  );
}
