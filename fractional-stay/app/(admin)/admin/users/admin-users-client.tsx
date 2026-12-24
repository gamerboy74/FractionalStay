"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { staggerChildren, fadeUp } from "@/lib/motion";
import {
  Search,
  ShieldCheck,
  Hotel,
  ShieldAlert,
  Edit2,
  CheckCircle2,
  XCircle,
  Clock,
  Phone,
  Mail,
  Calendar,
} from "lucide-react";
import { toast } from "sonner";

export interface AdminUserItem {
  id: string;
  full_name: string;
  email?: string;
  phone: string;
  role: "SUPER_ADMIN" | "HOTEL_OWNER" | "HOTEL_STAFF" | "CUSTOMER";
  id_verified: boolean;
  total_bookings?: number;
  created_at: string;
}

interface Props {
  initialUsers: AdminUserItem[];
}

export function AdminUsersClient({ initialUsers }: Props) {
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [verificationFilter, setVerificationFilter] = useState<"ALL" | "VERIFIED" | "UNVERIFIED">("ALL");

  const [loadingId, setLoadingId] = useState<string | null>(null);

  // Role Change Modal State
  const [targetUser, setTargetUser] = useState<AdminUserItem | null>(null);
  const [selectedRole, setSelectedRole] = useState<AdminUserItem["role"]>("CUSTOMER");
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [savingRole, setSavingRole] = useState(false);

  // Inspect Modal State
  const [inspectUser, setInspectUser] = useState<AdminUserItem | null>(null);

  const filtered = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    if (verificationFilter === "VERIFIED" && !u.id_verified) return false;
    if (verificationFilter === "UNVERIFIED" && u.id_verified) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        u.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalCustomers = users.filter((u) => u.role === "CUSTOMER").length;
  const totalOwners = users.filter((u) => u.role === "HOTEL_OWNER" || u.role === "HOTEL_STAFF").length;
  const verifiedCount = users.filter((u) => u.id_verified).length;

  async function toggleVerification(user: AdminUserItem) {
    const nextVerified = !user.id_verified;
    setLoadingId(user.id);

    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user.id,
          id_verified: nextVerified,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, id_verified: nextVerified } : u))
        );
        if (inspectUser && inspectUser.id === user.id) {
          setInspectUser({ ...inspectUser, id_verified: nextVerified });
        }
        toast.success(
          nextVerified
            ? `${user.full_name || "User"} marked as DigiLocker verified!`
            : `Verification revoked for ${user.full_name || "User"}.`
        );
      } else {
        toast.error(data.error || "Failed to update verification status");
      }
    } catch {
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, id_verified: nextVerified } : u))
      );
      toast.success(
        nextVerified
          ? `${user.full_name || "User"} marked as verified (preview mode)!`
          : `Verification revoked (preview mode).`
      );
    } finally {
      setLoadingId(null);
    }
  }

  async function handleSaveRole() {
    if (!targetUser) return;
    setSavingRole(true);

    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: targetUser.id,
          role: selectedRole,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setUsers((prev) =>
          prev.map((u) => (u.id === targetUser.id ? { ...u, role: selectedRole } : u))
        );
        if (inspectUser && inspectUser.id === targetUser.id) {
          setInspectUser({ ...inspectUser, role: selectedRole });
        }
        toast.success(`Role updated to ${selectedRole} for ${targetUser.full_name}!`);
        setRoleModalOpen(false);
      } else {
        toast.error(data.error || "Failed to update role");
      }
    } catch {
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: selectedRole } : u))
      );
      toast.success(`Role updated to ${selectedRole} (preview mode)!`);
      setRoleModalOpen(false);
    } finally {
      setSavingRole(false);
    }
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black mb-1 text-fs-ink">User & Partner Accounts</h1>
          <p className="text-xs text-fs-muted font-medium">
            Verified guest profiles, hotel partners, front desk staff, and access controls
          </p>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Total Users</p>
          <p className="text-xl sm:text-2xl font-black text-fs-ink truncate">{users.length}</p>
          <p className="text-[11px] text-fs-muted mt-1">Platform members</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Customers / Guests</p>
          <p className="text-xl sm:text-2xl font-black text-fs-ink truncate">{totalCustomers}</p>
          <p className="text-[11px] text-fs-muted mt-1">Hourly stay bookers</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Hotel Partners & Staff</p>
          <p className="text-xl sm:text-2xl font-black text-fs-ink truncate">{totalOwners}</p>
          <p className="text-[11px] text-fs-muted mt-1">Operators & managers</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">DigiLocker Verified</p>
          <p className="text-2xl font-black text-fs-success">{verifiedCount}</p>
          <p className="text-[11px] text-fs-muted mt-1">Govt ID approved</p>
        </div>
      </motion.div>

      {/* Filter and Search */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fs-muted" />
          <input
            type="text"
            placeholder="Search by name, phone, email, or user ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white border border-fs-border rounded-2xl pl-10 pr-4 py-2.5 text-xs text-fs-ink placeholder-fs-muted shadow-sm focus:outline-none focus:border-fs-ink transition-colors"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          {[
            { id: "ALL", label: "All Roles" },
            { id: "CUSTOMER", label: "Customers" },
            { id: "HOTEL_OWNER", label: "Hotel Owners" },
            { id: "HOTEL_STAFF", label: "Hotel Staff" },
            { id: "SUPER_ADMIN", label: "Admins" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setRoleFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                roleFilter === tab.id
                  ? "bg-fs-ink text-white shadow-sm"
                  : "bg-white border border-fs-border text-fs-muted hover:text-fs-ink hover:bg-fs-surface"
              }`}
            >
              {tab.label}
            </button>
          ))}
          <div className="w-px h-6 bg-fs-border self-center mx-1" />
          {[
            { id: "ALL", label: "All KYC" },
            { id: "VERIFIED", label: "Verified" },
            { id: "UNVERIFIED", label: "Unverified" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setVerificationFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                verificationFilter === tab.id
                  ? "bg-fs-ink text-white shadow-sm"
                  : "bg-white border border-fs-border text-fs-muted hover:text-fs-ink hover:bg-fs-surface"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Users table */}
      <motion.div variants={fadeUp}>
        <div className="bg-white border border-neutral-200/80 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-neutral-200 text-neutral-600 bg-neutral-50 font-bold whitespace-nowrap">
                <tr>
                  <th className="p-4">User Profile</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Phone</th>
                  <th className="p-4">ID Verification</th>
                  <th className="p-4">Member Since</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-neutral-50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-neutral-100 text-black flex items-center justify-center font-bold text-xs shadow-sm flex-shrink-0 border border-neutral-200">
                          {u.full_name ? u.full_name.charAt(0).toUpperCase() : "U"}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-fs-ink truncate">{u.full_name || "Unnamed User"}</p>
                          <p className="text-[11px] text-fs-muted truncate">{u.email ?? "auth@fractionalstay.com"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          u.role === "SUPER_ADMIN"
                            ? "bg-fs-primary text-white shadow-sm"
                            : u.role === "HOTEL_OWNER"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : u.role === "HOTEL_STAFF"
                            ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                            : "bg-fs-surface text-fs-ink border border-fs-border"
                        }`}
                      >
                        {u.role === "SUPER_ADMIN" && <ShieldCheck size={11} />}
                        {u.role === "HOTEL_OWNER" && <Hotel size={11} />}
                        {u.role.replace("_", " ")}
                      </span>
                    </td>
                    <td className="p-4 text-xs font-mono font-medium text-neutral-700">
                      {u.phone}
                    </td>
                    <td className="p-4">
                      {u.id_verified ? (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-bold">
                          <ShieldCheck size={14} /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-700 font-semibold">
                          <ShieldAlert size={14} /> Unverified
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-xs text-neutral-500">
                      {new Date(u.created_at).toLocaleDateString("en-IN", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setTargetUser(u);
                            setSelectedRole(u.role);
                            setRoleModalOpen(true);
                          }}
                          className="text-xs text-neutral-600 hover:text-black"
                        >
                          <Edit2 size={12} /> Role
                        </Button>

                        <Button
                          size="sm"
                          variant={u.id_verified ? "secondary" : "primary"}
                          loading={loadingId === u.id}
                          onClick={() => toggleVerification(u)}
                          className={u.id_verified ? "border-fs-border text-fs-ink-secondary text-xs" : "bg-fs-primary hover:bg-fs-primary-hover text-white text-xs"}
                        >
                          {u.id_verified ? "Revoke KYC" : "Verify KYC"}
                        </Button>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setInspectUser(u)}
                          className="text-xs text-neutral-500 hover:text-black"
                        >
                          Inspect
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-xs text-neutral-400">
                      No users match the search filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </motion.div>

      {/* Role Change Modal */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title="Change Platform Access Role"
      >
        <div className="space-y-4 text-fs-ink">
          <p className="text-xs text-neutral-500 font-medium">
            Updating role for: <strong className="text-black">{targetUser?.full_name}</strong> ({targetUser?.phone})
          </p>

          <div className="space-y-2">
            {[
              { role: "CUSTOMER", label: "Customer / Guest", desc: "Can search and book hourly micro-stays." },
              { role: "HOTEL_STAFF", label: "Hotel Front Desk Staff", desc: "Can scan turnstile QR codes and manage live guest check-ins." },
              { role: "HOTEL_OWNER", label: "Hotel Partner / Owner", desc: "Full ownership of properties, room rates, and bank settlement configuration." },
              { role: "SUPER_ADMIN", label: "Super Administrator", desc: "Complete platform oversight, approval controls, and financial dispatches." },
            ].map((r) => (
              <label
                key={r.role}
                onClick={() => setSelectedRole(r.role as any)}
                className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
                  selectedRole === r.role
                    ? "bg-neutral-50 border-black shadow-sm"
                    : "bg-white border-neutral-200 hover:border-neutral-300"
                }`}
              >
                <input
                  type="radio"
                  name="roleSelection"
                  checked={selectedRole === r.role}
                  onChange={() => setSelectedRole(r.role as any)}
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold text-xs text-black">{r.label}</p>
                  <p className="text-[11px] text-neutral-500">{r.desc}</p>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setRoleModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={savingRole} onClick={handleSaveRole} className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white font-bold">
              Save Role Assignment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Inspect User Profile Modal */}
      {inspectUser && (
        <Modal
          open={!!inspectUser}
          onClose={() => setInspectUser(null)}
          title="Account Inspection"
        >
          <div className="space-y-4 text-xs text-fs-ink">
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
              <div className="w-12 h-12 rounded-xl bg-white border border-neutral-200 flex items-center justify-center font-bold text-lg text-black">
                {inspectUser.full_name ? inspectUser.full_name.charAt(0).toUpperCase() : "U"}
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-black">{inspectUser.full_name || "Unnamed"}</h4>
                <p className="text-neutral-500">{inspectUser.email || "No email linked"}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-mono text-[11px] bg-white border border-neutral-200 px-2 py-0.5 rounded font-bold">
                    {inspectUser.role}
                  </span>
                  {inspectUser.id_verified ? (
                    <span className="text-emerald-700 font-bold inline-flex items-center gap-1">
                      <CheckCircle2 size={12} /> DigiLocker Verified
                    </span>
                  ) : (
                    <span className="text-amber-700 font-semibold inline-flex items-center gap-1">
                      <XCircle size={12} /> ID Not Uploaded
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-neutral-100 pt-3">
              <div className="flex justify-between py-1 border-b border-neutral-100">
                <span className="text-neutral-500 font-medium">User System UUID:</span>
                <span className="font-mono font-bold text-neutral-800">{inspectUser.id}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-neutral-100">
                <span className="text-neutral-500 font-medium">Primary Contact:</span>
                <span className="font-mono font-bold text-black">{inspectUser.phone}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-neutral-100">
                <span className="text-neutral-500 font-medium">Registration Date:</span>
                <span className="font-semibold text-black">{new Date(inspectUser.created_at).toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <Button
                variant={inspectUser.id_verified ? "secondary" : "primary"}
                onClick={() => toggleVerification(inspectUser)}
                className={inspectUser.id_verified ? "border-fs-border text-fs-ink-secondary" : "bg-fs-primary hover:bg-fs-primary-hover text-white"}
              >
                {inspectUser.id_verified ? "Revoke Verification" : "Mark DigiLocker Verified"}
              </Button>
              <Button variant="ghost" onClick={() => setInspectUser(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </motion.div>
  );
}
