import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
  glow?: "mint" | "violet" | "cyan" | "none";
  padding?: "sm" | "md" | "lg" | "none";
}

const paddingMap = { none: "", sm: "p-4", md: "p-6", lg: "p-8" };

export function GlassCard({ className, hover = false, glow = "none", padding = "md", children, ...props }: GlassCardProps) {
  return (
    <div
      className={cn(
        "glass",
        hover && "glass-hover cursor-pointer",
        (glow === "mint" || glow === "violet") && "glow-mint",
        glow === "cyan" && "glow-cyan",
        paddingMap[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
