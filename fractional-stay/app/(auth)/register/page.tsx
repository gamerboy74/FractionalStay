"use client";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Clock, Mail, Lock, User, Phone, Building2 } from "lucide-react";
import { toast } from "sonner";
import { fadeUp, staggerChildren } from "@/lib/motion";
import { cn } from "@/lib/utils";

const schema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  email:     z.string().email("Invalid email"),
  phone:     z.string().regex(/^\+?[0-9]{10,13}$/, "Invalid phone number"),
  password:  z.string().min(8, "Min 8 characters"),
  intent:    z.enum(["customer", "hotel_owner"]),
});
type FormData = z.infer<typeof schema>;

function RegisterContent() {
  const router = useRouter();
  const params = useSearchParams();
  const defaultRole = (params.get("role") ?? "customer") as "customer" | "hotel_owner";
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { intent: defaultRole },
  });

  const intent = watch("intent");

  async function onSubmit({ email, password, full_name, phone, intent }: FormData) {
    setLoading(true);
    const supabase = createClient();
    const targetNext = intent === "hotel_owner" ? "/hotel/onboarding" : "/account/bookings";

    const { data: signUpData, error } = await supabase.auth.signUp({
      email, password,
      options: {
        data: { full_name, phone, intent },
        emailRedirectTo: `${location.origin}/api/auth/callback?next=${encodeURIComponent(targetNext)}`,
      },
    });

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    // When email confirmation is disabled or session is immediately issued
    if (signUpData.session) {
      if (intent === "hotel_owner") {
        toast.success("Partner account created! Let's set up your hotel property.");
        router.push("/hotel/onboarding");
      } else {
        toast.success("Account created successfully! Welcome to FractionalStay.");
        router.push("/account/bookings");
      }
      return;
    }

    toast.success("Verification link dispatched! Please verify your inbox to activate your account.");
    router.push(`/login?email=${encodeURIComponent(email)}`);
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10 sm:py-20">
      <motion.div
        className="w-full max-w-lg z-10"
        variants={staggerChildren} initial="hidden" animate="visible"
      >
        <motion.div variants={fadeUp} className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-fs-primary flex items-center justify-center shadow-[0_4px_14px_rgba(232,54,99,0.28)]">
              <Clock size={20} className="text-white" />
            </div>
            <span className="font-bold text-xl text-fs-ink">
              <span className="text-fs-primary">Fractional</span><span className="text-fs-ink">Stay</span>
            </span>
          </Link>
          <p className="text-fs-muted text-sm mt-3">Create your free account</p>
        </motion.div>

        <motion.div variants={fadeUp}>
          <GlassCard padding="lg" className="border-fs-border bg-white shadow-sm">
            {/* Role selector */}
            <div className="grid grid-cols-2 gap-3 mb-6 p-1 bg-fs-surface border border-fs-border rounded-xl">
              {(["customer", "hotel_owner"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setValue("intent", r)}
                  className={cn(
                    "flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer",
                    intent === r
                      ? "bg-fs-ink text-white shadow-sm"
                      : "text-fs-muted hover:text-fs-ink hover:bg-white/60"
                  )}
                >
                  {r === "customer" ? <><User size={14} /> Guest</> : <><Building2 size={14} /> Hotel Owner</>}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Input id="full_name" label="Full name" placeholder="Ravi Kumar"
                icon={<User size={16} />} error={errors.full_name?.message} {...register("full_name")} />
              <Input id="email" type="email" label="Email" placeholder="you@example.com"
                icon={<Mail size={16} />} error={errors.email?.message} {...register("email")} />
              <Input id="phone" type="tel" label="Phone" placeholder="+91 98765 43210"
                icon={<Phone size={16} />} error={errors.phone?.message} {...register("phone")} />
              <Input id="password" type="password" label="Password" placeholder="••••••••"
                icon={<Lock size={16} />} error={errors.password?.message} {...register("password")} />

              <p className="text-xs text-[var(--color-text-muted)]">
                By creating an account you agree to our{" "}
                <Link href="/terms" className="text-neutral-900 font-bold hover:underline">Terms of Service</Link>
                {" "}and{" "}
                <Link href="/privacy" className="text-neutral-900 font-bold hover:underline">Privacy Policy</Link>.
              </p>

              <Button type="submit" fullWidth loading={loading} className="mt-2">
                Create Account
              </Button>
            </form>

            <p className="text-center text-sm text-[var(--color-text-muted)] mt-6">
              Already have an account?{" "}
              <Link href="/login" className="text-neutral-900 hover:underline font-bold">Sign in</Link>
            </p>
          </GlassCard>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh flex items-center justify-center text-slate-500 text-sm">Loading registration...</div>}>
      <RegisterContent />
    </Suspense>
  );
}
