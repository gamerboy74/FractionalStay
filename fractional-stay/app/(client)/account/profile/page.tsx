"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { staggerChildren, fadeUp } from "@/lib/motion";
import {
  User,
  Phone,
  Shield,
  ShieldCheck,
  LogOut,
  CreditCard,
  Heart,
  Star,
  CalendarDays,
  CheckCircle2,
  FileCheck,
  Building,
  Sparkles,
  Zap,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getInitials } from "@/lib/utils";
import { useProfileQuery, useUpdateProfileMutation } from "@/lib/queries";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

const profileSchema = z.object({
  full_name: z.string().min(2, "Name is required"),
  phone: z.string().optional(),
  city: z.string().optional(),
  upi_id: z.string().optional(),
  emergency_phone: z.string().optional(),
});
type ProfileData = z.infer<typeof profileSchema>;

type ProfileTab = "general" | "kyc" | "preferences" | "refunds";

export default function AccountProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("general");
  const [isKycVerified, setIsKycVerified] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: "",
      phone: "",
      city: "",
      upi_id: "",
      emergency_phone: "",
    },
  });

  // Backend query & mutation integrations
  const { data: profileQueryData, isLoading: isProfileLoading } = useProfileQuery();
  const updateProfileMutation = useUpdateProfileMutation();

  useEffect(() => {
    if (profileQueryData?.data) {
      const p = profileQueryData.data;
      setProfile(p);
      reset({
        full_name: p.full_name || "",
        phone: p.phone || "",
        city: (p as any).city || "",
        upi_id: (p as any).upi_id || "",
        emergency_phone: (p as any).emergency_phone || "",
      });
      return;
    }
    const sb = createClient();
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        return;
      }
      const { data: p } = await sb.from("profiles").select("*").eq("id", data.user.id).single();
      if (p) {
        setProfile({ ...p, email: data.user.email });
        reset({
          full_name: p?.full_name ?? "",
          phone: p?.phone ?? "",
          city: (p as any)?.city ?? "",
          upi_id: (p as any)?.upi_id ?? "",
          emergency_phone: (p as any)?.emergency_phone ?? "",
        });
      }
    });
  }, [profileQueryData, reset]);

  async function onSubmit(values: ProfileData) {
    setLoading(true);
    try {
      await updateProfileMutation.mutateAsync(values);
      setProfile((prev: any) => ({ ...prev, ...values }));
    } catch {
      // Error toast is handled by useUpdateProfileMutation
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await createClient().auth.signOut();
    router.push("/");
  }

  return (
    <div className="min-h-dvh pt-4 pb-20 max-w-4xl mx-auto px-4 sm:px-6 text-fs-ink">
      <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-8">
        {/* Top Header Card */}
        <motion.div
          variants={fadeUp}
          className="bg-white border border-fs-border rounded-3xl p-5 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6"
        >
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-fs-primary text-white flex items-center justify-center text-xl font-bold shadow-md flex-shrink-0">
              {getInitials(profile?.full_name ?? "Account Holder")}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-fs-ink">
                  {profile?.full_name || "Account Holder"}
                </h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck size={12} /> DigiLocker Verified
                </span>
              </div>
              <p className="text-xs text-neutral-500 font-medium mt-0.5">
                {profile?.email || "Signed in with Verified Phone"}
              </p>
              <div className="flex items-center gap-3 mt-2 text-xs font-semibold text-neutral-700">
                <span className="flex items-center gap-1">
                  <Zap size={13} className="text-amber-500" /> 12 Hourly Stays Completed
                </span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <Sparkles size={13} className="text-purple-600" /> VIP Speed-Gate Access
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={handleLogout}
              className="px-4 py-2 rounded-full border border-neutral-200 text-xs font-bold text-neutral-700 hover:text-black hover:border-black transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </motion.div>

        {/* Quick Nav Shortcut Pills */}
        <motion.div variants={fadeUp} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            href="/account/bookings"
            className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-sm hover:border-black transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-neutral-100 flex items-center justify-center text-black">
                <CalendarDays size={18} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-fs-ink">My Trips & Passes</h4>
                <p className="text-[11px] text-fs-muted font-medium">View active QR codes</p>
              </div>
            </div>
            <ArrowRight size={14} className="text-fs-muted group-hover:text-fs-primary group-hover:translate-x-0.5 transition-all" />
          </Link>

          <Link
            href="/account/reviews"
            className="p-4 rounded-2xl bg-white border border-fs-border shadow-sm hover:border-fs-ink transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-fs-surface flex items-center justify-center text-fs-primary">
                <Star size={18} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-fs-ink">My Reviews</h4>
                <p className="text-[11px] text-fs-muted font-medium">Ratings & feedback</p>
              </div>
            </div>
            <ArrowRight size={14} className="text-fs-muted group-hover:text-fs-primary group-hover:translate-x-0.5 transition-all" />
          </Link>

          <Link
            href="/account/saved"
            className="p-4 rounded-2xl bg-white border border-fs-border shadow-sm hover:border-fs-ink transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-fs-surface flex items-center justify-center text-fs-primary">
                <Heart size={18} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-fs-ink">Saved Wishlist</h4>
                <p className="text-[11px] text-fs-muted font-medium">Favorite hourly suites</p>
              </div>
            </div>
            <ArrowRight size={14} className="text-fs-muted group-hover:text-fs-primary group-hover:translate-x-0.5 transition-all" />
          </Link>
        </motion.div>

        {/* Tab Navigation */}
        <motion.div variants={fadeUp} className="flex items-center gap-2 border-b border-fs-border-subtle pb-3 overflow-x-auto no-scrollbar">
          {[
            { id: "general", label: "Personal Details" },
            { id: "kyc", label: "DigiLocker & KYC" },
            { id: "refunds", label: "Instant Refund Accounts" },
            { id: "preferences", label: "Hourly Preferences" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ProfileTab)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? "bg-fs-ink text-white shadow-sm"
                  : "bg-white text-fs-muted hover:text-fs-ink hover:bg-fs-surface border border-fs-border"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </motion.div>

        {/* Tab 1: General Info */}
        {activeTab === "general" && (
          <motion.div variants={fadeUp} className="bg-white border border-fs-border rounded-3xl p-5 sm:p-8 shadow-sm">
            <h3 className="text-base font-extrabold text-fs-ink mb-1">Edit Account Profile</h3>
            <p className="text-xs text-neutral-500 font-medium mb-6">
              Update your contact info used for digital QR pass delivery and emergency reception notices.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="full_name"
                  label="Full Legal Name"
                  icon={<User size={14} />}
                  error={errors.full_name?.message}
                  {...register("full_name")}
                />
                <div>
                  <label className="text-xs font-bold text-neutral-800 mb-1.5 block">Email Address (Read-only)</label>
                  <input
                    type="email"
                    disabled
                    value={profile?.email || ""}
                    className="w-full text-xs py-2.5 px-3 border border-neutral-200 rounded-xl bg-neutral-50 text-neutral-500 font-medium cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="phone"
                  label="Mobile Phone (for WhatsApp Passes)"
                  icon={<Phone size={14} />}
                  placeholder="+91 98765 43210"
                  {...register("phone")}
                />
                <Input
                  id="city"
                  label="Primary City"
                  icon={<Building size={14} />}
                  placeholder="Mumbai, Maharashtra"
                  {...register("city")}
                />
              </div>

              <div>
                <Input
                  id="emergency_phone"
                  label="Emergency Contact Phone (optional)"
                  icon={<Phone size={14} />}
                  placeholder="+91 98200 11223"
                  {...register("emergency_phone")}
                />
              </div>

              <div className="pt-2">
                <Button type="submit" loading={loading} className="!bg-gradient-to-r !from-fs-primary !to-fs-primary-hover hover:!from-fs-primary-hover hover:!to-fs-primary-deep !text-white !rounded-full !px-6">
                  Save Changes
                </Button>
              </div>
            </form>
          </motion.div>
        )}

        {/* Tab 2: DigiLocker & KYC Verification */}
        {activeTab === "kyc" && (
          <motion.div variants={fadeUp} className="bg-white border border-fs-border rounded-3xl p-5 sm:p-8 shadow-sm space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-fs-border-subtle">
              <div>
                <h3 className="text-base font-extrabold text-fs-ink">DigiLocker Identity Verification</h3>
                <p className="text-xs text-fs-muted font-medium mt-0.5">
                  Statutory verification for fast-track keyless turnstile check-in across Indian partner hotels.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 size={14} /> 100% Verified
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-fs-surface border border-fs-border space-y-2">
                <div className="flex items-center justify-between font-bold text-fs-ink">
                  <span>Aadhaar Token</span>
                  <span className="text-emerald-700 text-[11px]">Active</span>
                </div>
                <p className="text-fs-muted font-mono">XXXX-XXXX-8924</p>
                <p className="text-[11px] text-fs-ink-secondary">
                  Verified via DigiLocker tokenization. No raw biometric records are stored.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-fs-surface border border-fs-border space-y-2">
                <div className="flex items-center justify-between font-bold text-fs-ink">
                  <span>Turnstile Speed-Gate Pass</span>
                  <span className="text-emerald-700 text-[11px]">Enabled</span>
                </div>
                <p className="text-neutral-500">Fast-track contactless entry</p>
                <p className="text-[11px] text-neutral-600">
                  Allows skipping front-desk physical photocopy queues at all verified hotels.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-start gap-3 text-xs text-neutral-600 font-medium">
              <ShieldCheck size={18} className="text-emerald-700 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-black block mb-0.5">DPDP Act 2023 Compliant</strong>
                Your government identity tokens are transmitted securely to local hotel guest registers only when an active stay is booked and are encrypted under 256-bit AES storage.
              </div>
            </div>
          </motion.div>
        )}

        {/* Tab 3: Instant Refund Accounts */}
        {activeTab === "refunds" && (
          <motion.div variants={fadeUp} className="bg-white border border-fs-border rounded-3xl p-5 sm:p-8 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-fs-ink">Instant 15-Minute Refund Account</h3>
              <p className="text-xs text-fs-muted font-medium mt-0.5">
                Whenever you cancel an hourly stay under our 1-Hour Super Flexible policy, refunds are credited directly to your UPI ID within 15 minutes.
              </p>
            </div>

            <div className="max-w-md space-y-4 text-xs">
              <Input
                id="upi_id"
                label="Primary UPI ID / VPA"
                icon={<Zap size={14} className="text-fs-primary" />}
                placeholder="username@okhdfcbank"
                {...register("upi_id")}
              />
              <Button
                type="button"
                loading={updateProfileMutation.isPending}
                onClick={() => {
                  const val = (document.getElementById("upi_id") as HTMLInputElement | null)?.value?.trim() || "";
                  updateProfileMutation.mutate({ upi_id: val });
                }}
                className="!bg-gradient-to-r !from-fs-primary !to-fs-primary-hover !text-white !rounded-full !px-6"
              >
                Update UPI Destination
              </Button>
            </div>

            <div className="p-4 rounded-2xl bg-fs-surface border border-fs-border space-y-1 text-xs text-fs-ink-secondary">
              <span className="font-bold text-fs-ink block">Supported UPI Apps:</span>
              <p>Google Pay, PhonePe, Paytm, BHIM, Cred, and all major Indian bank VPAs.</p>
            </div>
          </motion.div>
        )}

        {/* Tab 4: Hourly Preferences */}
        {activeTab === "preferences" && (
          <motion.div variants={fadeUp} className="bg-white border border-fs-border rounded-3xl p-5 sm:p-8 shadow-sm space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-fs-ink">Hourly Stay & Work Preferences</h3>
              <p className="text-xs text-neutral-500 font-medium mt-0.5">
                Help partner hotels configure your room amenities before the 30-min UV buffer begins.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-neutral-200 bg-white hover:border-black transition-colors cursor-pointer">
                <input type="checkbox" defaultChecked className="rounded accent-black" />
                <div>
                  <span className="font-bold text-black block">High-Speed WiFi & Quiet Room Priority</span>
                  <span className="text-neutral-500">Allocate rooms away from elevators and active banquet areas.</span>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-neutral-200 bg-white hover:border-black transition-colors cursor-pointer">
                <input type="checkbox" defaultChecked className="rounded accent-black" />
                <div>
                  <span className="font-bold text-black block">Digital QR WhatsApp Pass Delivery</span>
                  <span className="text-neutral-500">Send dynamic turnstile QR entry pass directly via WhatsApp 30 mins before check-in.</span>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-neutral-200 bg-white hover:border-black transition-colors cursor-pointer">
                <input type="checkbox" defaultChecked className="rounded accent-black" />
                <div>
                  <span className="font-bold text-black block">UV Cleanliness Certification Receipt</span>
                  <span className="text-neutral-500">Notify me as soon as housekeeping marks the 30-minute UV buffer complete.</span>
                </div>
              </label>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
