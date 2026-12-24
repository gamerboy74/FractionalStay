import { NextResponse, type NextRequest } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { z } from "zod";

const AcceptInviteSchema = z.object({
  token: z.string().min(16, "Invalid invitation token"),
  full_name: z.string().trim().min(2, "Full name is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(request: NextRequest) {
  const rawBody = await request.json().catch(() => null);
  const parsed = AcceptInviteSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid invitation payload", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const { token, full_name, password } = parsed.data;
  const admin = createServiceClient();

  // 1. Validate cryptographic invitation token
  const { data: invite, error: inviteErr } = await admin
    .from("staff_invitations")
    .select("id, hotel_id, email, role, expires_at, accepted_at")
    .eq("token", token)
    .maybeSingle();

  if (inviteErr || !invite) {
    return NextResponse.json({ error: "Invitation token is invalid or not found." }, { status: 404 });
  }

  if (invite.accepted_at) {
    return NextResponse.json({ error: "This invitation has already been accepted." }, { status: 409 });
  }

  if (new Date(invite.expires_at).getTime() <= Date.now()) {
    return NextResponse.json({ error: "This invitation link has expired. Ask your hotel owner for a new invite." }, { status: 410 });
  }

  const supabase = await createClient();
  const { data: { user: existingSessionUser } } = await supabase.auth.getUser();

  let targetUserId: string | null = null;
  let signedInNewUser = false;

  if (
    existingSessionUser &&
    existingSessionUser.email?.toLowerCase() === invite.email.toLowerCase()
  ) {
    targetUserId = existingSessionUser.id;
    const currentRole = existingSessionUser.app_metadata?.fs_role;
    if (!currentRole || currentRole === "CUSTOMER") {
      await admin.auth.admin.updateUserById(targetUserId, {
        app_metadata: { ...(existingSessionUser.app_metadata ?? {}), fs_role: "HOTEL_STAFF" },
      });
    }
  } else {
    // Create new staff user via Admin API (server-controlled fs_role claim)
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: invite.email,
      password,
      email_confirm: true,
      user_metadata: { full_name },
      app_metadata: { fs_role: "HOTEL_STAFF" },
    });

    if (createErr || !created?.user) {
      const msg = createErr?.message || "Failed to provision staff account";
      if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("exists")) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in first and re-open this invite link." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    targetUserId = created.user.id;
    signedInNewUser = true;
  }

  // 2. Ensure profile exists with HOTEL_STAFF role
  const { error: profileErr } = await admin
    .from("profiles")
    .upsert(
      {
        id: targetUserId,
        role: "HOTEL_STAFF",
        full_name,
      },
      { onConflict: "id" }
    );

  if (profileErr) {
    return NextResponse.json({ error: profileErr.message }, { status: 500 });
  }

  // 3. Assign user to the hotel in hotel_staff
  const { error: staffErr } = await admin
    .from("hotel_staff")
    .upsert(
      {
        hotel_id: invite.hotel_id,
        user_id: targetUserId,
        staff_role: "FRONT_DESK",
        is_active: true,
      },
      { onConflict: "hotel_id,user_id" }
    );

  if (staffErr) {
    return NextResponse.json({ error: staffErr.message }, { status: 500 });
  }

  // 4. Mark invitation accepted atomically
  const { error: acceptErr } = await admin
    .from("staff_invitations")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id)
    .is("accepted_at", null);

  if (acceptErr) {
    return NextResponse.json({ error: acceptErr.message }, { status: 500 });
  }

  // 5. Establish real Supabase session for newly provisioned staff account
  if (signedInNewUser) {
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: invite.email,
      password,
    });
    if (signInErr) {
      return NextResponse.json({
        success: true,
        requiresLogin: true,
        message: "Staff account activated. Please sign in with your new credentials.",
      });
    }
  }

  return NextResponse.json({
    success: true,
    hotelId: invite.hotel_id,
    message: "Staff credentials activated.",
  });
}
