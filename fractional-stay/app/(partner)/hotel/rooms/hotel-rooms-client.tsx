"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatINR } from "@/lib/utils";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { BedDouble, Plus, Edit2, CheckCircle2, Sparkles, Trash2, AlertCircle, Wrench, Lock } from "lucide-react";
import { toast } from "sonner";
import type { RoomStatus } from "@/types";

export interface HotelRoomItem {
  id: string;
  room_number: string;
  floor: number;
  room_type_name: string;
  room_type_id: string;
  status: RoomStatus;
  current_guest?: string;
}

export interface HotelRoomTypeItem {
  id: string;
  name: string;
  capacity: number;
  base_hourly_rate: number;
  min_hours: number;
  max_hours: number;
  total_rooms: number;
}

interface Props {
  initialRooms: HotelRoomItem[];
  initialRoomTypes: HotelRoomTypeItem[];
  hotelId?: string;
}

export function HotelRoomsClient({ initialRooms, initialRoomTypes, hotelId }: Props) {
  const [rooms, setRooms]                 = useState<HotelRoomItem[]>(initialRooms);
  const [roomTypes, setRoomTypes]         = useState<HotelRoomTypeItem[]>(initialRoomTypes);
  const [filterStatus, setFilter]         = useState<string>("ALL");
  const [showAddRoom, setShowAddRoom]     = useState(false);
  const [showEditRate, setShowEditRate]   = useState<HotelRoomTypeItem | null>(null);
  const [newRoomNumber, setNewRoomNumber] = useState("");
  const [newRoomFloor, setNewRoomFloor]   = useState("1");
  const [newRoomTypeId, setNewRoomTypeId] = useState(initialRoomTypes[0]?.id ?? "");
  const [updatedRate, setUpdatedRate]     = useState("");
  const [isSubmitting, setIsSubmitting]   = useState(false);

  const availableCount = rooms.filter((r) => r.status === "available").length;
  const occupiedCount  = rooms.filter((r) => r.status === "occupied").length;
  const cleaningCount  = rooms.filter((r) => r.status === "cleaning").length;
  const blockedCount   = rooms.filter((r) => r.status === "maintenance" || r.status === "blocked").length;

  const filteredRooms = rooms.filter((r) => {
    if (filterStatus === "ALL") return true;
    if (filterStatus === "blocked_maintenance") return r.status === "maintenance" || r.status === "blocked";
    return r.status === filterStatus;
  });

  async function updateRoomStatus(roomId: string, newStatus: RoomStatus, reasonNote?: string) {
    // Optimistic UI update
    setRooms((prev) =>
      prev.map((r) => (r.id === roomId ? { ...r, status: newStatus } : r))
    );
    const targetRoom = rooms.find((r) => r.id === roomId);
    const label =
      newStatus === "available"
        ? "marked Available & Ready"
        : newStatus === "maintenance"
        ? "marked in Maintenance (blocked online)"
        : newStatus === "blocked"
        ? "held for Walk-in Cash Guest"
        : `updated to ${newStatus}`;
    toast.success(`Unit #${targetRoom?.room_number || ""} ${label}`);

    try {
      await fetch(`/api/rooms/${roomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, notes: reasonNote }),
      });
    } catch (err) {
      console.warn("Failed to persist room status to DB:", err);
    }
  }

  async function handleDeleteRoom(roomId: string, roomNumber: string) {
    if (!confirm(`Are you sure you want to remove Room #${roomNumber} from inventory?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/rooms/${roomId}`, { method: "DELETE" });
      const json = await res.json();

      if (!res.ok || json.error) {
        toast.error(json.error || "Failed to remove room");
        return;
      }

      setRooms((prev) => prev.filter((r) => r.id !== roomId));
      toast.success(`Room #${roomNumber} removed from inventory`);
    } catch (err) {
      console.warn("Room delete error:", err);
      setRooms((prev) => prev.filter((r) => r.id !== roomId));
      toast.success(`Room #${roomNumber} removed`);
    }
  }

  async function handleAddRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!newRoomNumber.trim()) return;

    setIsSubmitting(true);
    const rt = roomTypes.find((t) => t.id === newRoomTypeId) || roomTypes[0];
    const tempId = `temp-${Date.now()}`;
    const newRoom: HotelRoomItem = {
      id: tempId,
      room_number: newRoomNumber.trim(),
      floor: Number(newRoomFloor) || 1,
      room_type_id: rt?.id || newRoomTypeId,
      room_type_name: rt?.name ?? "Room",
      status: "available",
    };

    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_number: newRoom.room_number,
          floor: newRoom.floor,
          room_type_id: newRoom.room_type_id,
          status: newRoom.status,
          hotel_id: hotelId,
        }),
      });

      const json = await res.json();
      if (!res.ok || json.error) {
        toast.error(json.error || "Failed to add room");
        setIsSubmitting(false);
        return;
      }

      const created = json.room || newRoom;
      setRooms((prev) => [...prev, created]);
      setNewRoomNumber("");
      setShowAddRoom(false);
      toast.success(`Room #${created.room_number} added to inventory!`);
    } catch (err) {
      console.warn("Room addition error:", err);
      setRooms((prev) => [...prev, newRoom]);
      setNewRoomNumber("");
      setShowAddRoom(false);
      toast.success(`Room #${newRoom.room_number} added successfully!`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSaveRate(e: React.FormEvent) {
    e.preventDefault();
    if (!showEditRate || !updatedRate) return;
    const rateNum = Number(updatedRate);
    if (isNaN(rateNum) || rateNum <= 0) return;

    const rtId = showEditRate.id;
    setRoomTypes((prev) =>
      prev.map((rt) =>
        rt.id === rtId ? { ...rt, base_hourly_rate: rateNum } : rt
      )
    );
    setShowEditRate(null);
    toast.success(`Hourly rate updated to ${formatINR(rateNum)}/hr`);

    try {
      await fetch("/api/rooms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room_type_id: rtId, base_hourly_rate: rateNum }),
      });
    } catch (err) {
      console.warn("Rate adjustment sync:", err);
    }
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black mb-1 text-fs-ink">Room Inventory & Status</h1>
          <p className="text-sm text-fs-muted font-medium">Live room availability, hourly rate controls, and housekeeping turnover</p>
        </div>
        <Button onClick={() => setShowAddRoom(true)} className="w-full sm:w-auto justify-center gap-2 bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep font-bold px-4 py-2.5 rounded-xl shadow-xs cursor-pointer">
          <Plus size={16} /> Add Room
        </Button>
      </motion.div>

      {/* Room Types summary */}
      <motion.div variants={fadeUp}>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
          {roomTypes.map((rt) => (
            <GlassCard key={rt.id} padding="md" className="border-fs-border bg-white shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-fs-ink text-sm">{rt.name}</h3>
                  <button
                    onClick={() => {
                      setShowEditRate(rt);
                      setUpdatedRate(String(rt.base_hourly_rate));
                    }}
                    className="p-1.5 rounded-lg text-xs gap-1 font-semibold text-fs-ink-secondary hover:text-fs-ink border border-fs-border bg-fs-surface hover:bg-white flex items-center cursor-pointer transition-colors"
                  >
                    <Edit2 size={12} /> Edit
                  </button>
                </div>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className="text-xl font-black text-fs-ink">{formatINR(rt.base_hourly_rate)}</span>
                  <span className="text-xs text-fs-muted font-medium">/ hour</span>
                </div>
                <div className="text-xs text-fs-muted font-medium space-y-0.5">
                  <p>Capacity: {rt.capacity} guest{rt.capacity > 1 ? "s" : ""}</p>
                  <p>Duration window: {rt.min_hours}h – {rt.max_hours}h</p>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      </motion.div>

      {/* Filter Tabs */}
      <motion.div variants={fadeUp} className="flex gap-2 border-b border-fs-border-subtle pb-3 overflow-x-auto no-scrollbar">
        {[
          { id: "ALL", label: `All Units (${rooms.length})` },
          { id: "available", label: `Available (${availableCount})` },
          { id: "occupied", label: `Occupied (${occupiedCount})` },
          { id: "cleaning", label: `Cleaning (${cleaningCount})` },
          { id: "blocked_maintenance", label: `Maintenance & Blocked (${blockedCount})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
              filterStatus === tab.id
                ? "bg-fs-ink text-white shadow-xs"
                : "bg-white border border-fs-border text-fs-muted hover:border-fs-ink hover:text-fs-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </motion.div>

      {/* Room Grid */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
        {filteredRooms.map((r) => (
          <GlassCard key={r.id} padding="none" className="p-3 sm:p-4 border-fs-border bg-white shadow-sm space-y-2.5 sm:space-y-3 flex flex-col justify-between min-w-0">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-fs-muted">Unit / Bed</span>
                  <p className="text-lg font-black text-fs-ink">#{r.room_number}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={
                      r.status === "available"
                        ? "available"
                        : r.status === "occupied"
                        ? "occupied"
                        : r.status === "cleaning"
                        ? "cleaning"
                        : r.status === "maintenance"
                        ? "maintenance"
                        : "pending"
                    }
                    label={
                      r.status === "maintenance"
                        ? "Maintenance"
                        : r.status === "blocked"
                        ? "Walk-in Hold"
                        : r.status
                    }
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteRoom(r.id, r.room_number)}
                    title="Remove Room"
                    aria-label={`Remove room ${r.room_number}`}
                    className="p-2 -mr-1 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="text-xs text-fs-ink-secondary">
                <p className="font-bold text-fs-ink">{r.room_type_name}</p>
                <p className="text-neutral-500 font-medium">Floor {r.floor}</p>
                {r.current_guest && (
                  <span className="text-indigo-800 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded text-[11px] font-bold inline-block mt-1">
                    Guest: {r.current_guest}
                  </span>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-neutral-100 flex items-center gap-1.5 flex-wrap">
              {r.status === "cleaning" && (
                <div className="flex items-center gap-1.5 w-full">
                  <Button
                    size="sm"
                    fullWidth
                    variant="secondary"
                    onClick={() => updateRoomStatus(r.id, "available")}
                    className="text-xs gap-1 text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                  >
                    <CheckCircle2 size={13} /> Ready for Guest
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateRoomStatus(r.id, "maintenance")}
                    className="text-xs p-2 text-orange-700 border border-orange-200/80 hover:bg-orange-50 cursor-pointer"
                    title="Needs repair or maintenance"
                  >
                    <Wrench size={13} />
                  </Button>
                </div>
              )}

              {r.status === "available" && (
                <div className="flex flex-wrap items-center gap-1.5 w-full">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateRoomStatus(r.id, "cleaning")}
                    className="text-xs flex-1 min-w-[68px] gap-1 text-amber-700 border border-amber-200/80 hover:bg-amber-50 cursor-pointer"
                    title="Mark cleaning in progress"
                  >
                    <Sparkles size={12} /> Clean
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateRoomStatus(r.id, "maintenance")}
                    className="text-xs flex-1 min-w-[68px] gap-1 text-orange-700 border border-orange-200/80 hover:bg-orange-50 cursor-pointer"
                    title="Mark in maintenance (stops online bookings for this bed/room)"
                  >
                    <Wrench size={12} /> Repair
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateRoomStatus(r.id, "blocked")}
                    className="text-xs flex-1 min-w-[68px] gap-1 text-purple-700 border border-purple-200/80 hover:bg-purple-50 cursor-pointer"
                    title="Hold for cash walk-in guest (prevents double-booking)"
                  >
                    <Lock size={12} /> Hold
                  </Button>
                </div>
              )}

              {r.status === "occupied" && (
                <Button
                  size="sm"
                  fullWidth
                  variant="ghost"
                  onClick={() => updateRoomStatus(r.id, "cleaning")}
                  className="text-xs gap-1 text-neutral-700 border border-neutral-200 hover:bg-neutral-100 cursor-pointer"
                >
                  Check-out & Clean
                </Button>
              )}

              {r.status === "maintenance" && (
                <div className="flex flex-col gap-1.5 w-full">
                  <span className="text-[11px] font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2 py-1 rounded-lg truncate">
                    In Repair
                  </span>
                  <Button
                    size="sm"
                    fullWidth
                    variant="secondary"
                    onClick={() => updateRoomStatus(r.id, "available")}
                    className="text-xs gap-1 text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                  >
                    <CheckCircle2 size={13} /> Repaired &amp; Ready
                  </Button>
                </div>
              )}

              {r.status === "blocked" && (
                <div className="flex flex-col gap-1.5 w-full">
                  <span className="text-[11px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-1 rounded-lg truncate">
                    Walk-in Hold
                  </span>
                  <Button
                    size="sm"
                    fullWidth
                    variant="secondary"
                    onClick={() => updateRoomStatus(r.id, "available")}
                    className="text-xs gap-1 text-neutral-800 bg-neutral-100 border-neutral-300 hover:bg-neutral-200 cursor-pointer"
                  >
                    Release Hold
                  </Button>
                </div>
              )}
            </div>
          </GlassCard>
        ))}
      </motion.div>

      {/* Add Room Modal */}
      <Modal open={showAddRoom} onClose={() => setShowAddRoom(false)} title="Add New Room">
        <form onSubmit={handleAddRoom} className="space-y-4">
          <Input
            label="Room Number"
            placeholder="e.g. 204"
            value={newRoomNumber}
            onChange={(e) => setNewRoomNumber(e.target.value)}
            required
          />
          <Input
            label="Floor"
            type="number"
            value={newRoomFloor}
            onChange={(e) => setNewRoomFloor(e.target.value)}
            required
          />
          <div>
            <label className="text-sm font-medium text-neutral-700 mb-1.5 block">
              Room Category
            </label>
            <select
              value={newRoomTypeId}
              onChange={(e) => setNewRoomTypeId(e.target.value)}
              className="w-full bg-white border border-fs-border rounded-lg px-3 py-2 text-sm text-fs-ink focus:outline-none focus:ring-1 focus:ring-fs-ink"
            >
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id} className="bg-white text-fs-ink">
                  {rt.name} ({formatINR(rt.base_hourly_rate)}/hr)
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button type="button" variant="ghost" fullWidth onClick={() => setShowAddRoom(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth loading={isSubmitting} className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep">
              Create Room
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Rate Modal */}
      <Modal open={Boolean(showEditRate)} onClose={() => setShowEditRate(null)} title="Update Hourly Tariff">
        {showEditRate && (
          <form onSubmit={handleSaveRate} className="space-y-4">
            <p className="text-xs text-fs-muted">
              Changing the hourly rate for <strong>{showEditRate.name}</strong> will take effect immediately for all new micro-stay bookings.
            </p>
            <Input
              label="Base Hourly Rate (₹)"
              type="number"
              min="99"
              max="9999"
              value={updatedRate}
              onChange={(e) => setUpdatedRate(e.target.value)}
              prefix="₹"
              required
            />
            <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
              <Button type="button" variant="ghost" fullWidth onClick={() => setShowEditRate(null)}>
                Cancel
              </Button>
              <Button type="submit" fullWidth className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep">
                Save Rate
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </motion.div>
  );
}
