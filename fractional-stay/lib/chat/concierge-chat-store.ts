import { createServiceClient } from "@/lib/supabase/server";

export interface ChatMessage {
  id: string;
  sender: "guest" | "host" | "system";
  text: string;
  created_at: string;
  status: "sending" | "sent" | "delivered";
  flagged_circumvention?: boolean;
  metadata?: {
    actionChip?: string;
    quickReplyType?: "wifi" | "turnstile" | "luggage" | "extend" | "transit";
  };
}

export interface ChatThreadContext {
  hotel_id: string;
  hotel_name: string;
  hotel_image?: string;
  host_name: string;
  host_verified: boolean;
  response_time: string;
  customer_id?: string;
  guest_name?: string;
  booking_slot?: {
    date: string;
    time: string;
    duration_hours: number;
    room_name: string;
    turnstile_gate: string;
    backup_pin: string;
  };
}

export interface ThreadSummary {
  threadId: string;
  hotelId: string;
  guestName: string;
  guestAvatar?: string;
  roomName: string;
  slotTime: string;
  speedGate: string;
  backupPin: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  hasSafetyFlag?: boolean;
}

export function scanSafetyGuardrails(text: string): {
  isSuspicious: boolean;
  reason?: string;
  warning?: string;
} {
  const phoneRegex = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\b\d{10}\b|(\b\d[\s.-]?){10}\b/;
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
  const paymentKeywords = [
    "pay cash", "cash payment", "direct payment", "direct transfer",
    "wire transfer", "pay offline", "outside the app", "outside app",
    "bypass fee", "direct upi", "phonepe me", "gpay me", "paytm me",
    "deal privately", "private booking",
  ];
  const containsPaymentKeyword = paymentKeywords.some((keyword) =>
    text.toLowerCase().includes(keyword)
  );

  if (phoneRegex.test(text) || emailRegex.test(text)) {
    return {
      isSuspicious: true,
      reason: "CONTACT_INFO_SHARED",
      warning:
        "FractionalStay Security Note: Direct phone or email exchange is restricted before booking confirmation to protect your reservation under our Zero-Risk Guarantee.",
    };
  }

  if (containsPaymentKeyword) {
    return {
      isSuspicious: true,
      reason: "OFF_PLATFORM_PAYMENT",
      warning:
        "FractionalStay Trust & Safety: All fractional payments must be processed on FractionalStay to ensure automatic Turnstile QR activation and instant refunds.",
    };
  }

  return { isSuspicious: false };
}

const isUuid = (val: string | undefined | null): val is string =>
  Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

export async function fetchThreadMessages(
  threadId: string,
  context?: Partial<ChatThreadContext>
): Promise<ChatMessage[]> {
  try {
    const admin = createServiceClient();
    const { data: rows, error } = await admin
      .from("concierge_messages")
      .select("id, sender, text, is_guardrail_warning, created_at")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true });

    if (!error && rows && rows.length > 0) {
      return rows.map((r: any) => ({
        id: r.id,
        sender: r.sender,
        text: r.text,
        created_at: r.created_at,
        status: "delivered",
        flagged_circumvention: Boolean(r.is_guardrail_warning),
      }));
    }
  } catch {
    // Graceful fallback if table hasn't been migrated yet
  }

  const hostName = context?.host_name || "Concierge Host";
  const hotelName = context?.hotel_name || "the property";
  return [
    {
      id: `msg-welcome-${threadId}`,
      sender: "host",
      text: `Welcome! I'm ${hostName} at ${hotelName}. Feel free to ask any questions about turnstile gate access, early luggage storage, or room amenities. How can I assist your stay today?`,
      created_at: new Date().toISOString(),
      status: "delivered",
    },
  ];
}

export async function addPersistedMessageToThread(
  threadId: string,
  userMessage: string,
  context?: Partial<ChatThreadContext>
): Promise<{
  storedUserMessage: ChatMessage;
  autoReply?: ChatMessage;
  guardrailWarning?: string;
}> {
  const safety = scanSafetyGuardrails(userMessage);
  const admin = createServiceClient();
  const nowIso = new Date().toISOString();

  // Upsert thread metadata scoped to the actual hotel_id & customer_id
  await admin.from("concierge_threads").upsert(
    {
      id: threadId,
      hotel_id: isUuid(context?.hotel_id) ? context!.hotel_id : null,
      customer_id: isUuid(context?.customer_id) ? context!.customer_id : null,
      guest_name: context?.guest_name || "Verified Guest",
      room_name: context?.booking_slot?.room_name || "Hourly Suite",
      unread_count: 1,
      last_message_at: nowIso,
    },
    { onConflict: "id" }
  );

  const { data: insertedGuest, error: insertErr } = await admin
    .from("concierge_messages")
    .insert({
      thread_id: threadId,
      sender: "guest",
      text: userMessage,
      is_guardrail_warning: safety.isSuspicious,
      created_at: nowIso,
    })
    .select("id, sender, text, is_guardrail_warning, created_at")
    .single();

  if (insertErr) {
    throw new Error(insertErr.message);
  }

  const storedUserMessage: ChatMessage = {
    id: insertedGuest.id,
    sender: "guest",
    text: insertedGuest.text,
    created_at: insertedGuest.created_at,
    status: "delivered",
    flagged_circumvention: Boolean(insertedGuest.is_guardrail_warning),
  };

  const lower = userMessage.toLowerCase();
  let replyText = "";
  let quickType: "wifi" | "turnstile" | "luggage" | "extend" | "transit" | undefined;

  if (lower.includes("wifi") || lower.includes("wi-fi") || lower.includes("internet")) {
    quickType = "wifi";
    replyText =
      "High-Speed WiFi details are provided on your check-in pass once your slot activates. Dedicated desk coverage is available across all suites.";
  } else if (lower.includes("turnstile") || lower.includes("access") || lower.includes("qr") || lower.includes("check in") || lower.includes("gate")) {
    quickType = "turnstile";
    replyText =
      "Your turnstile QR pass activates 10 minutes before your scheduled check-in time in My Trips.";
  } else if (lower.includes("luggage") || lower.includes("bag") || lower.includes("cloakroom") || lower.includes("storage")) {
    quickType = "luggage";
    replyText =
      "Luggage cloakroom storage is available at reception up to 2 hours before check-in and 1 hour after checkout.";
  } else if (lower.includes("extend") || lower.includes("extra hour") || lower.includes("later") || lower.includes("more time")) {
    quickType = "extend";
    replyText =
      "You can extend your reservation from your Bookings dashboard subject to next-slot availability.";
  } else if (safety.isSuspicious) {
    replyText =
      "Notice from FractionalStay Concierge: To keep your booking eligible for instant digital turnstile entry and our refund guarantee, all communications and payments must remain inside FractionalStay.";
  } else {
    const host = context?.host_name || "On-duty Concierge Officer";
    replyText = `Thank you for your message! ${host} has received your inquiry.`;
  }

  let autoReply: ChatMessage | undefined;
  if (replyText) {
    const { data: insertedReply } = await admin
      .from("concierge_messages")
      .insert({
        thread_id: threadId,
        sender: "host",
        text: replyText,
        is_guardrail_warning: false,
        created_at: new Date(Date.now() + 200).toISOString(),
      })
      .select("id, sender, text, created_at")
      .single();

    if (insertedReply) {
      autoReply = {
        id: insertedReply.id,
        sender: "host",
        text: insertedReply.text,
        created_at: insertedReply.created_at,
        status: "delivered",
        metadata: { quickReplyType: quickType },
      };
    }
  }

  return {
    storedUserMessage,
    autoReply,
    guardrailWarning: safety.warning,
  };
}

export async function fetchHotelOwnerThreads(hotelId?: string): Promise<ThreadSummary[]> {
  if (!hotelId || !isUuid(hotelId)) return [];
  try {
    const admin = createServiceClient();
    const { data: threads, error } = await admin
      .from("concierge_threads")
      .select("id, hotel_id, guest_name, room_name, unread_count, last_message_at, concierge_messages(text, is_guardrail_warning, created_at)")
      .eq("hotel_id", hotelId)
      .order("last_message_at", { ascending: false })
      .limit(50);

    if (error || !threads) return [];

    return threads.map((t: any) => {
      const msgs = Array.isArray(t.concierge_messages)
        ? [...t.concierge_messages].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        : [];
      const latest = msgs[0];
      return {
        threadId: t.id,
        hotelId: t.hotel_id,
        guestName: t.guest_name || "Guest",
        roomName: t.room_name || "Hourly Suite",
        slotTime: "Active Inquiry",
        speedGate: "Express Turnstile",
        backupPin: "—",
        lastMessage: latest?.text || "",
        lastMessageTime: new Date(t.last_message_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        unreadCount: t.unread_count ?? 0,
        hasSafetyFlag: msgs.some((m: any) => m.is_guardrail_warning),
      };
    });
  } catch {
    return [];
  }
}

export async function addPersistedHostReply(
  threadId: string,
  hotelId: string,
  replyText: string
): Promise<ChatMessage> {
  const admin = createServiceClient();
  const nowIso = new Date().toISOString();

  // Verify thread belongs to hotelId if it already exists
  const { data: existingThread } = await admin
    .from("concierge_threads")
    .select("id, hotel_id")
    .eq("id", threadId)
    .maybeSingle();

  if (existingThread && existingThread.hotel_id && existingThread.hotel_id !== hotelId) {
    throw new Error("Unauthorized: thread belongs to another property");
  }

  if (!existingThread) {
    await admin.from("concierge_threads").insert({
      id: threadId,
      hotel_id: isUuid(hotelId) ? hotelId : null,
      guest_name: "Guest",
      room_name: "Hourly Suite",
      unread_count: 0,
      last_message_at: nowIso,
    });
  } else {
    await admin
      .from("concierge_threads")
      .update({ unread_count: 0, last_message_at: nowIso })
      .eq("id", threadId);
  }

  const { data: inserted, error } = await admin
    .from("concierge_messages")
    .insert({
      thread_id: threadId,
      sender: "host",
      text: replyText,
      is_guardrail_warning: false,
      created_at: nowIso,
    })
    .select("id, sender, text, created_at")
    .single();

  if (error || !inserted) {
    throw new Error(error?.message || "Failed to send host reply");
  }

  return {
    id: inserted.id,
    sender: "host",
    text: inserted.text,
    created_at: inserted.created_at,
    status: "delivered",
  };
}

export async function markPersistedThreadAsRead(threadId: string, hotelId: string): Promise<void> {
  if (!isUuid(hotelId)) return;
  try {
    const admin = createServiceClient();
    await admin
      .from("concierge_threads")
      .update({ unread_count: 0 })
      .eq("id", threadId)
      .eq("hotel_id", hotelId);
  } catch {
    // ignore if not migrated yet
  }
}
