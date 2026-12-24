"use client";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { sanitizeRedirectPath } from "@/lib/utils";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Clock, Mail, Lock, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { fadeUp, staggerChildren } from "@/lib/motion";

const schema = z.object({
  email:    z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
type FormData = z.infer<typeof schema>;

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const from = sanitizeRedirectPath(params.get("from"), "/");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit({ email, password }: FormData) {
    setLoading(true);
    const supabase = createClient();
    const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    // Explicit origin navigation takes precedence (e.g. redirected from /hotel/settings)
    if (from && from !== "/" && !from.startsWith("/login") && !from.startsWith("/register")) {
      router.push(from);
      router.refresh();
      return;
    }

    // Persona-based smart landing
    const role = authData.user?.app_metadata?.fs_role || "CUSTOMER";

    if (role === "SUPER_ADMIN") {
      toast.success("Signed in to Platform Control Center");
      router.push("/admin");
    } else if (role === "HOTEL_OWNER" || role === "HOTEL_STAFF") {
      toast.success("Signed in to Hotel Partner Operations");
      router.push("/hotel/dashboard");
    } else {
      toast.success("Signed in successfully");
      router.push("/account/bookings");
    }
    router.refresh();
  }

  async function signInWithGoogle() {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/api/auth/callback?next=${encodeURIComponent(from)}` },
    });
  }

  async function handleForgotPassword() {
    const emailInput = (document.getElementById("email") as HTMLInputElement | null)?.value?.trim();
    if (!emailInput) {
      toast.error("Enter your email address above first, then click Forgot password.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(emailInput, {
      redirectTo: `${location.origin}/api/auth/callback?next=/account/profile`,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password reset link sent to your email.");
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10 sm:py-20">
      <motion.div
        className="w-full max-w-md z-10"
        variants={staggerChildren} initial="hidden" animate="visible"
      >
        {/* Logo */}
        <motion.div variants={fadeUp} className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-fs-primary flex items-center justify-center shadow-[0_4px_14px_rgba(232,54,99,0.28)]">
              <Clock size={20} className="text-white" />
            </div>
            <span className="font-bold text-xl text-fs-ink">
              <span className="text-fs-primary">Fractional</span><span className="text-fs-ink">Stay</span>
            </span>
          </Link>
          <p className="text-fs-muted text-sm mt-3">Welcome back — sign in to your account</p>
        </motion.div>

        <motion.div variants={fadeUp}>
          <GlassCard padding="lg" className="border-neutral-200 bg-white shadow-sm space-y-4">
            {/* Email/Password Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Input
                id="email"
                type="email"
                label="Email"
                placeholder="you@example.com"
                icon={<Mail size={16} />}
                error={errors.email?.message}
                {...register("email")}
              />

              <Input
                id="password"
                type={showPwd ? "text" : "password"}
                label="Password"
                placeholder="••••••••"
                icon={<Lock size={16} />}
                error={errors.password?.message}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPwd(v => !v)}
                    aria-label={showPwd ? "Hide password" : "Show password"}
                    className="p-1 text-neutral-400 hover:text-neutral-600 transition-colors cursor-pointer"
                  >
                    {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                }
                {...register("password")}
              />

              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs text-neutral-500 hover:text-neutral-800 transition-colors cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white font-semibold py-3 rounded-xl"
                disabled={loading}
              >
                {loading ? "Signing in…" : "Sign In"}
              </Button>
            </form>

            {/* Google OAuth */}
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50 transition-all text-sm font-medium text-neutral-700"
            >
              <svg width="18" height="18" viewBox="0 0 48 48" fill="none">
                <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/>
                <path fill="#FF3D00" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/>
                <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/>
                <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/>
              </svg>
              Continue with Google
            </button>

            <p className="text-center text-sm text-neutral-500">
              Don't have an account?{" "}
              <Link href="/register" className="font-semibold text-neutral-800 hover:text-black transition-colors">
                Create one free
              </Link>
            </p>
          </GlassCard>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh flex items-center justify-center text-slate-500 text-sm">Loading sign in...</div>}>
      <LoginContent />
    </Suspense>
  );
}
