"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Clock, Lock, User, Building2, CheckCircle2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { fadeUp, staggerChildren } from "@/lib/motion";

const schema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirm_password: z.string().min(8, "Confirm your password"),
}).refine(data => data.password === data.confirm_password, {
  message: "Passwords do not match",
  path: ["confirm_password"],
});

type FormData = z.infer<typeof schema>;

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  async function onSubmit(data: FormData) {
    if (!token) {
      toast.error("Missing invitation token. Please use the invite link sent by your hotel owner.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/hotel/staff/accept-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          full_name: data.full_name,
          password: data.password,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Failed to accept staff invitation");
        return;
      }

      toast.success(json.message || "Welcome aboard! Staff credentials activated.");
      setAccepted(true);
      setTimeout(() => {
        router.push(json.requiresLogin ? "/login?from=/hotel/bookings" : "/hotel/bookings");
        router.refresh();
      }, 1200);
    } catch (err: any) {
      toast.error(err.message || "Failed to accept staff invitation");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10 sm:py-20 bg-neutral-50/50">
      <motion.div
        className="w-full max-w-md z-10"
        variants={staggerChildren}
        initial="hidden"
        animate="visible"
      >
        {/* Header */}
        <motion.div variants={fadeUp} className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-fs-primary flex items-center justify-center shadow-[0_4px_14px_rgba(232,54,99,0.28)]">
              <Clock size={20} className="text-white" />
            </div>
            <span className="font-bold text-xl text-fs-ink">
              <span className="text-fs-primary">Fractional</span><span className="text-fs-ink">Stay</span>
            </span>
          </Link>
          <div className="mt-4 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
            <Building2 size={13} />
            Staff Team Invitation
          </div>
          <p className="text-neutral-500 text-sm mt-2">
            You've been invited to join the hotel operations team.
          </p>
        </motion.div>

        <motion.div variants={fadeUp}>
          <GlassCard padding="lg" className="border-neutral-200 bg-white shadow-sm space-y-5">
            {accepted ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-600">
                  <CheckCircle2 size={32} />
                </div>
                <h3 className="font-bold text-lg text-neutral-900">Credentials Activated</h3>
                <p className="text-xs text-neutral-500">
                  Redirecting you to the Hotel Turnstile & Check-in console...
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80 text-xs text-neutral-600 flex items-start gap-2.5">
                  <ShieldCheck size={16} className="text-neutral-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-neutral-900">Role Assigned: Hotel Operations Staff</span>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      Grants access to turnstile QR scanner, guest check-ins, and room status management.
                    </p>
                  </div>
                </div>

                <Input
                  id="full_name"
                  label="Your Full Name"
                  placeholder="e.g. Rahul Sharma"
                  icon={<User size={16} />}
                  error={errors.full_name?.message}
                  {...register("full_name")}
                />

                <Input
                  id="password"
                  type="password"
                  label="Create Password"
                  placeholder="••••••••••••"
                  icon={<Lock size={16} />}
                  error={errors.password?.message}
                  {...register("password")}
                />

                <Input
                  id="confirm_password"
                  type="password"
                  label="Confirm Password"
                  placeholder="••••••••••••"
                  icon={<Lock size={16} />}
                  error={errors.confirm_password?.message}
                  {...register("confirm_password")}
                />

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white font-semibold py-3 rounded-xl mt-2"
                  disabled={loading}
                >
                  {loading ? "Activating Credentials..." : "Accept & Join Hotel Operations"}
                </Button>
              </form>
            )}
          </GlassCard>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="min-h-dvh flex items-center justify-center text-slate-500 text-sm">Loading invitation...</div>}>
      <AcceptInviteContent />
    </Suspense>
  );
}
