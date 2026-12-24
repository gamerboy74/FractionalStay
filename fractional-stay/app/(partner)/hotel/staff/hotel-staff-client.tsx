"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { staggerChildren, fadeUp } from "@/lib/motion";
import {
  Users,
  UserPlus,
  ShieldCheck,
  QrCode,
  Clock,
  Phone,
  Mail,
  Search,
  CheckCircle2,
  XCircle,
  MoreVertical,
  X,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

export interface StaffMember {
  id: string;
  full_name: string;
  role: "FRONT_DESK" | "HOUSEKEEPING_LEAD" | "PROPERTY_MANAGER" | "SECURITY";
  email: string;
  phone: string;
  status: "ON_DUTY" | "OFF_DUTY";
  shift_timing: string;
  qr_access_granted: boolean;
  assigned_floors: string;
  joined_at: string;
}

export function HotelStaffClient() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [filterRole, setFilterRole] = useState<string>("ALL");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [loading, setLoading] = useState(true);

  // Form State
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newRole, setNewRole] = useState<StaffMember["role"]>("FRONT_DESK");
  const [newShift, setNewShift] = useState("08:00 AM – 04:00 PM (Morning)");
  const [newFloors, setNewFloors] = useState("Floor 1");
  const [newQrAccess, setNewQrAccess] = useState(true);

  // Hydrate staff from API on mount
  useEffect(() => {
    fetch("/api/hotel/staff")
      .then((r) => r.json())
      .then((d) => {
        if (d?.data) {
          setStaff(d.data);
        }
      })
      .catch((err) => console.warn("Staff hydration notice:", err))
      .finally(() => setLoading(false));
  }, []);

  // Summary Metrics
  const onDutyCount = staff.filter((s) => s.status === "ON_DUTY").length;
  const qrEnabledCount = staff.filter((s) => s.qr_access_granted).length;
  const housekeepingCount = staff.filter((s) => s.role === "HOUSEKEEPING_LEAD").length;

  const filteredStaff = staff.filter((s) => {
    const matchesSearch =
      s.full_name.toLowerCase().includes(search.toLowerCase()) ||
      s.phone.includes(search) ||
      s.email.toLowerCase().includes(search.toLowerCase());
    const matchesRole = filterRole === "ALL" || s.role === filterRole;
    const matchesStatus = filterStatus === "ALL" || s.status === filterStatus;
    return matchesSearch && matchesRole && matchesStatus;
  });

  async function toggleDuty(id: string) {
    const currentMember = staff.find((s) => s.id === id);
    const nextStatus = currentMember?.status === "ON_DUTY" ? "OFF_DUTY" : "ON_DUTY";

    setStaff((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          toast.success(`${s.full_name} is now marked ${nextStatus.replace("_", " ")}`);
          return { ...s, status: nextStatus };
        }
        return s;
      })
    );

    try {
      await fetch("/api/hotel/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus }),
      });
    } catch (err) {
      console.warn("Staff duty status sync:", err);
    }
  }

  async function toggleQrAccess(id: string) {
    const currentMember = staff.find((s) => s.id === id);
    const nextAccess = !currentMember?.qr_access_granted;

    setStaff((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          toast.success(
            nextAccess
              ? `Turnstile QR Scanner access granted to ${s.full_name}`
              : `Turnstile QR Scanner access revoked for ${s.full_name}`
          );
          return { ...s, qr_access_granted: nextAccess };
        }
        return s;
      })
    );

    try {
      await fetch("/api/hotel/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, qr_access_granted: nextAccess }),
      });
    } catch (err) {
      console.warn("Staff QR access sync:", err);
    }
  }

  async function handleInviteStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!newName || !newEmail || !newPhone) {
      toast.error("Please fill in all required fields");
      return;
    }

    const tempId = `st-${Date.now()}`;
    const newMember: StaffMember = {
      id: tempId,
      full_name: newName,
      role: newRole,
      email: newEmail,
      phone: newPhone,
      status: "ON_DUTY",
      shift_timing: newShift,
      qr_access_granted: newQrAccess,
      assigned_floors: newFloors,
      joined_at: "Just now",
    };

    setStaff([newMember, ...staff]);
    toast.success(`Invite dispatched to ${newEmail} with Turnstile QR pass credentials!`);
    setShowInviteModal(false);

    try {
      await fetch("/api/hotel/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newMember),
      });
    } catch (err) {
      console.warn("Staff invite sync:", err);
    }

    // Reset Form
    setNewName("");
    setNewEmail("");
    setNewPhone("");
  }

  async function handleDeleteStaff(id: string, name: string) {
    if (!confirm(`Are you sure you want to remove ${name} from the staff roster?`)) return;

    setStaff((prev) => prev.filter((s) => s.id !== id));
    toast.success(`${name} removed from roster`);

    try {
      await fetch(`/api/hotel/staff?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch (err) {
      console.warn("Staff deletion error:", err);
    }
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-fs-ink">
      {/* Page Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fs-ink flex items-center gap-2">
            <Users size={24} className="text-fs-primary" />
            Staff & Housekeeping Roster
          </h1>
          <p className="text-xs text-fs-muted mt-1">
            Manage front-desk operators, 30-min UV buffer housekeeping leads, and digital QR turnstile clearance.
          </p>
        </div>

        <button
          onClick={() => setShowInviteModal(true)}
          className="w-full sm:w-auto justify-center bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm inline-flex items-center gap-2 self-start cursor-pointer transition-colors"
        >
          <UserPlus size={16} />
          <span>Add Staff Member</span>
        </button>
      </motion.div>

      {/* KPI Metric Cards */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <GlassCard padding="md" className="space-y-1 bg-white border-fs-border shadow-sm">
          <div className="flex items-center justify-between text-xs text-fs-muted font-medium">
            <span>On Duty Now</span>
            <span className="w-2 h-2 rounded-full bg-fs-success animate-pulse" />
          </div>
          <p className="text-2xl font-black text-fs-ink">{onDutyCount}</p>
          <p className="text-[11px] text-fs-muted">of {staff.length} registered</p>
        </GlassCard>

        <GlassCard padding="md" className="space-y-1 bg-white border-fs-border shadow-sm">
          <div className="flex items-center justify-between text-xs text-fs-muted font-medium">
            <span>Turnstile Access</span>
            <QrCode size={14} className="text-fs-muted" />
          </div>
          <p className="text-2xl font-black text-fs-ink">{qrEnabledCount}</p>
          <p className="text-[11px] font-semibold text-fs-success">Scanner keys active</p>
        </GlassCard>

        <GlassCard padding="md" className="space-y-1 bg-white border-fs-border shadow-sm">
          <div className="flex items-center justify-between text-xs text-fs-muted font-medium">
            <span>Housekeeping</span>
            <Sparkles size={14} className="text-fs-primary" />
          </div>
          <p className="text-2xl font-black text-fs-ink">{housekeepingCount}</p>
          <p className="text-[11px] text-fs-muted">30-min turnaround buffer</p>
        </GlassCard>

        <GlassCard padding="md" className="space-y-1 bg-white border-fs-border shadow-sm">
          <div className="flex items-center justify-between text-xs text-fs-muted font-medium">
            <span>Shift Compliance</span>
            <CheckCircle2 size={14} className="text-fs-success" />
          </div>
          <p className="text-2xl font-black text-fs-ink">100%</p>
          <p className="text-[11px] text-fs-muted">On schedule</p>
        </GlassCard>
      </motion.div>

      {/* Filters & Search */}
      <motion.div variants={fadeUp} className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fs-muted" />
          <input
            type="text"
            placeholder="Search staff by name, phone or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-fs-border text-fs-ink text-xs placeholder:text-fs-muted focus:outline-none focus:ring-2 focus:ring-fs-ink shadow-xs transition-all"
          />
        </div>

        {/* Role Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
          {[
            { id: "ALL", label: "All Roles" },
            { id: "FRONT_DESK", label: "Front Desk" },
            { id: "HOUSEKEEPING_LEAD", label: "Housekeeping" },
            { id: "PROPERTY_MANAGER", label: "Managers" },
            { id: "SECURITY", label: "Security" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterRole(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer border ${
                filterRole === tab.id
                  ? "bg-fs-ink text-white font-bold border-fs-ink shadow-xs"
                  : "bg-white border-fs-border text-fs-muted hover:text-fs-ink hover:border-fs-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Staff Roster Table */}
      <motion.div variants={fadeUp}>
        <GlassCard padding="none" className="overflow-hidden bg-white border-neutral-200/80 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-neutral-100 text-xs text-neutral-500 bg-neutral-50/70 whitespace-nowrap">
                <tr>
                  <th className="p-4 font-semibold">Staff Member</th>
                  <th className="p-4 font-semibold">Role & Assigned Area</th>
                  <th className="p-4 font-semibold">Current Shift</th>
                  <th className="p-4 font-semibold">Duty Status</th>
                  <th className="p-4 font-semibold">Turnstile QR</th>
                  <th className="p-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-xs text-neutral-500">
                      No staff members match the selected criteria.
                    </td>
                  </tr>
                ) : (
                  filteredStaff.map((s) => (
                    <tr key={s.id} className="hover:bg-neutral-50/50 transition-colors">
                      {/* Name & Contact */}
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-fs-surface text-fs-ink border border-fs-border flex items-center justify-center font-bold text-xs shadow-xs">
                            {s.full_name
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .slice(0, 2)}
                          </div>
                          <div>
                            <p className="font-bold text-fs-ink text-xs">{s.full_name}</p>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-neutral-500">
                              <span className="flex items-center gap-1">
                                <Phone size={10} /> {s.phone}
                              </span>
                              <span>·</span>
                              <span className="flex items-center gap-1">
                                <Mail size={10} /> {s.email}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role & Area */}
                      <td className="p-4">
                        <span className="text-xs font-bold text-fs-ink block">
                          {s.role.replace("_", " ")}
                        </span>
                        <span className="text-[11px] text-neutral-500">{s.assigned_floors}</span>
                      </td>

                      {/* Shift Timing */}
                      <td className="p-4">
                        <div className="flex items-center gap-1.5 text-xs text-neutral-700">
                          <Clock size={12} className="text-neutral-400" />
                          <span>{s.shift_timing}</span>
                        </div>
                      </td>

                      {/* Duty Status */}
                      <td className="p-4">
                        <button
                          onClick={() => toggleDuty(s.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-all ${
                            s.status === "ON_DUTY"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : "bg-neutral-100 text-neutral-600 border border-neutral-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              s.status === "ON_DUTY" ? "bg-emerald-500" : "bg-neutral-400"
                            }`}
                          />
                          <span>{s.status === "ON_DUTY" ? "On Duty" : "Off Duty"}</span>
                        </button>
                      </td>

                      {/* QR Turnstile */}
                      <td className="p-4">
                        <button
                          onClick={() => toggleQrAccess(s.id)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                            s.qr_access_granted
                              ? "text-emerald-700 hover:text-emerald-800"
                              : "text-neutral-400 hover:text-neutral-600"
                          }`}
                        >
                          <QrCode size={13} />
                          <span>{s.qr_access_granted ? "Authorized" : "Disabled"}</span>
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => toggleDuty(s.id)}
                            className="px-2.5 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-lg text-xs font-semibold border border-neutral-200 cursor-pointer transition-colors"
                          >
                            Shift Switch
                          </button>
                          <button
                            onClick={() => handleDeleteStaff(s.id, s.full_name)}
                            title="Remove staff member"
                            className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-100 transition-colors cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </motion.div>

      {/* Add Staff Modal */}
      <AnimatePresence>
        {showInviteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white border border-fs-border p-5 sm:p-6 rounded-2xl shadow-xl text-fs-ink space-y-4"
            >
              <div className="flex items-center justify-between border-b border-fs-border-subtle pb-3">
                <h3 className="font-bold text-base flex items-center gap-2 text-fs-ink">
                  <UserPlus size={18} className="text-fs-primary" /> Add New Hotel Staff Member
                </h3>
                <button
                  onClick={() => setShowInviteModal(false)}
                  aria-label="Close invite modal"
                  className="p-2 -mr-1 text-fs-muted hover:text-fs-ink cursor-pointer rounded-lg"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleInviteStaff} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold block mb-1 text-fs-ink-secondary">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Kulkarni"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  <div className="min-w-0">
                    <label className="font-semibold block mb-1 text-fs-ink-secondary">Email Address *</label>
                    <input
                      type="email"
                      required
                      placeholder="ramesh@hotel.com"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full min-w-0 px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="font-semibold block mb-1 text-fs-ink-secondary">Phone Number *</label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      className="w-full min-w-0 px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  <div className="min-w-0">
                    <label className="font-semibold block mb-1 text-fs-ink-secondary">Role</label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as any)}
                      className="w-full min-w-0 px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink"
                    >
                      <option value="FRONT_DESK" className="bg-white text-fs-ink">Front Desk Reception</option>
                      <option value="HOUSEKEEPING_LEAD" className="bg-white text-fs-ink">Housekeeping Lead</option>
                      <option value="PROPERTY_MANAGER" className="bg-white text-fs-ink">Property Manager</option>
                      <option value="SECURITY" className="bg-white text-fs-ink">Security & Turnstile</option>
                    </select>
                  </div>
                  <div className="min-w-0">
                    <label className="font-semibold block mb-1 text-fs-ink-secondary">Shift Schedule</label>
                    <select
                      value={newShift}
                      onChange={(e) => setNewShift(e.target.value)}
                      className="w-full min-w-0 px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink"
                    >
                      <option value="08:00 AM – 04:00 PM (Morning)" className="bg-white text-fs-ink">08:00 AM – 04:00 PM (Morning)</option>
                      <option value="04:00 PM – 12:00 AM (Evening)" className="bg-white text-fs-ink">04:00 PM – 12:00 AM (Evening)</option>
                      <option value="12:00 AM – 08:00 AM (Night)" className="bg-white text-fs-ink">12:00 AM – 08:00 AM (Night)</option>
                      <option value="09:00 AM – 06:00 PM (Full Day)" className="bg-white text-fs-ink">09:00 AM – 06:00 PM (Full Day)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-semibold block mb-1 text-fs-ink-secondary">Assigned Operational Area</label>
                  <input
                    type="text"
                    placeholder="e.g. Floors 1-3, UV Buffer Station"
                    value={newFloors}
                    onChange={(e) => setNewFloors(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="grantQr"
                    checked={newQrAccess}
                    onChange={(e) => setNewQrAccess(e.target.checked)}
                    className="rounded accent-fs-primary"
                  />
                  <label htmlFor="grantQr" className="text-xs text-fs-muted">
                    Grant Turnstile Master Scanner & Reception Check-in App Access
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-fs-border-subtle">
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-fs-muted hover:text-fs-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm cursor-pointer"
                  >
                    Save & Dispatch Credentials
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
