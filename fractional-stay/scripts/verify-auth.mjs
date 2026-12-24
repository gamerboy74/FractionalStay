// scripts/verify-auth.mjs
async function runTests() {
  const base = "http://localhost:3000";
  console.log("🚀 Verifying Auth & Routing Endpoints at", base);

  let passed = 0;
  let total = 0;

  async function test(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${name}:`, err.message);
    }
  }

  // 1. Login Page Loads
  await test("GET /login renders 200", async () => {
    const res = await fetch(`${base}/login`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  });

  // 2. Register Page Loads
  await test("GET /register renders 200", async () => {
    const res = await fetch(`${base}/register`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  });

  // 3. Auth Callback without code redirects to login
  await test("GET /api/auth/callback redirects to /login?error=auth_callback_failed", async () => {
    const res = await fetch(`${base}/api/auth/callback`, { redirect: "manual" });
    const location = res.headers.get("location") || "";
    if (res.status !== 307 && res.status !== 302 && res.status !== 308) {
      throw new Error(`Expected redirect status (302/307), got ${res.status}`);
    }
    if (!location.includes("/login")) {
      throw new Error(`Expected redirect to /login, got ${location}`);
    }
  });

  // 4. API Staff Invite generates invite URL
  await test("POST /api/hotel/staff/invite creates secure token", async () => {
    const res = await fetch(`${base}/api/hotel/staff/invite`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: "fs_demo_session=true; fs_demo_role=HOTEL_OWNER",
      },
      body: JSON.stringify({
        email: "reception@grandstay.com",
        full_name: "Amit Patel",
        role: "FRONT_DESK",
      }),
    });

    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const data = await res.json();
    if (!data.success || !data.invitation.invite_url.includes("accept-invite")) {
      throw new Error(`Invalid invitation payload: ${JSON.stringify(data)}`);
    }
  });

  // 5. Accept Invite Page Loads
  await test("GET /accept-invite renders 200", async () => {
    const res = await fetch(`${base}/accept-invite?token=demo-test-token`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  });

  // 6. Hotel root page redirect check
  await test("GET /hotel redirects to dashboard or onboarding", async () => {
    const res = await fetch(`${base}/hotel`, {
      redirect: "manual",
      headers: {
        Cookie: "fs_demo_session=true; fs_demo_role=HOTEL_OWNER",
      },
    });
    if (res.status !== 307 && res.status !== 302 && res.status !== 308) {
      throw new Error(`Expected redirect status, got ${res.status}`);
    }
    const loc = res.headers.get("location") || "";
    if (!loc.includes("/hotel/dashboard") && !loc.includes("/hotel/onboarding")) {
      throw new Error(`Expected redirect to dashboard or onboarding, got ${loc}`);
    }
  });

  console.log(`\n📊 Summary: ${passed}/${total} auth tests passed!`);
  if (passed !== total) process.exit(1);
}

runTests();
