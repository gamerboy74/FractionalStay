import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  fetchThreadMessages,
  addPersistedMessageToThread,
  fetchHotelOwnerThreads,
  addPersistedHostReply,
  markPersistedThreadAsRead,
} from "@/lib/chat/concierge-chat-store";
import { requireHotelStaff, requireUser, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";

const PostConciergeSchema = z.object({
  hotel_id: z.string().min(1),
  thread_id: z.string().min(1).optional(),
  message: z.string().trim().min(1, "Message content is required").max(2000),
  action: z.enum(["host_reply", "guest_inquiry"]).optional().default("guest_inquiry"),
  context: z.any().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const isAllThreads = searchParams.get("all_threads") === "true";
    const markRead = searchParams.get("mark_read") === "true";
    const requestedHotelId = searchParams.get("hotel_id");

    if (isAllThreads || markRead) {
      const ctx = await requireHotelStaff();
      const { hotelId } = await getHotelPartnerContext();
      const targetHotelId = requestedHotelId || hotelId;
      if (!targetHotelId) {
        return NextResponse.json({ success: true, threads: [], messages: [] });
      }
      await verifyHotelAccess(targetHotelId, ctx);

      if (isAllThreads) {
        const threads = await fetchHotelOwnerThreads(targetHotelId);
        return NextResponse.json({ success: true, threads });
      }

      const threadId = searchParams.get("thread_id") || targetHotelId;
      await markPersistedThreadAsRead(threadId, targetHotelId);
      const messages = await fetchThreadMessages(threadId, {
        hotel_name: searchParams.get("hotel_name") || "Property Concierge",
        host_name: searchParams.get("host_name") || "Host Concierge",
      });
      return NextResponse.json({ success: true, thread_id: threadId, messages });
    }

    const hotelId = requestedHotelId || "";
    const threadId = searchParams.get("thread_id") || hotelId;
    if (!threadId) {
      return NextResponse.json({ success: true, thread_id: "", messages: [] });
    }

    const messages = await fetchThreadMessages(threadId, {
      hotel_name: searchParams.get("hotel_name") || "Property Concierge",
      host_name: searchParams.get("host_name") || "Host Concierge",
    });

    return NextResponse.json({
      success: true,
      thread_id: threadId,
      messages,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = PostConciergeSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Message content is required", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { hotel_id, message, action, context } = parsed.data;
    const thread_id = parsed.data.thread_id || hotel_id;

    if (action === "host_reply") {
      const ctx = await requireHotelStaff();
      const { hotelId } = await getHotelPartnerContext();
      const targetHotelId = hotel_id && hotel_id !== "default" ? hotel_id : hotelId;
      if (!targetHotelId) {
        return NextResponse.json({ error: "No active hotel property found" }, { status: 400 });
      }
      await verifyHotelAccess(targetHotelId, ctx);

      const hostMessage = await addPersistedHostReply(thread_id, targetHotelId, message);
      return NextResponse.json({
        success: true,
        message: hostMessage,
      });
    }

    const ctx = await requireUser();
    const scopedThreadId = parsed.data.thread_id || `${hotel_id}:${ctx.user.id}`;
    const threadResult = await addPersistedMessageToThread(scopedThreadId, message, {
      ...(context || {}),
      hotel_id,
      customer_id: ctx.user.id,
      guest_name: ctx.user.user_metadata?.full_name || ctx.user.email?.split("@")[0] || "Guest",
    });

    return NextResponse.json({
      success: true,
      thread_id: scopedThreadId,
      stored_message: threadResult.storedUserMessage,
      auto_reply: threadResult.autoReply,
      guardrail_warning: threadResult.guardrailWarning,
      ticket_id: `CNG-${Date.now().toString(36).toUpperCase()}`,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
