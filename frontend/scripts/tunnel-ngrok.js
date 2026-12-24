/**
 * Tunnel using ngrok
 * Requires: npm install -g ngrok or npx ngrok
 *
 * Auth token can be set via:
 * - NGROK_AUTHTOKEN environment variable
 * - ngrok config add-authtoken <token> (persistent)
 */

const { spawn } = require("child_process");
const PORT = process.env.PORT || 3000;
const AUTHTOKEN = process.env.NGROK_AUTHTOKEN;

console.log("🌐 Starting ngrok tunnel...\n");
console.log(`📡 Local server: http://localhost:${PORT}`);

if (AUTHTOKEN) {
  console.log("🔑 Using auth token from NGROK_AUTHTOKEN");
} else {
  console.log(
    "⚠️  No NGROK_AUTHTOKEN found. Using unauthenticated session (limited)."
  );
  console.log(
    "💡 Get your token from https://dashboard.ngrok.com/get-started/your-authtoken"
  );
  console.log("💡 Then run: ngrok config add-authtoken <your-token>");
  console.log("   OR set NGROK_AUTHTOKEN environment variable\n");
}

console.log("⏳ Creating tunnel...\n");

// Build ngrok command with optional auth token
const ngrokArgs = ["http", PORT.toString()];
if (AUTHTOKEN) {
  ngrokArgs.unshift("--authtoken", AUTHTOKEN);
}

// Check if ngrok is installed globally, otherwise use npx
const ngrok = spawn("ngrok", ngrokArgs, {
  stdio: "inherit",
  shell: true,
});

// Handle errors
ngrok.on("error", (error) => {
  console.error("❌ Error starting ngrok:", error.message);
  console.log("\n💡 Try installing ngrok:");
  console.log("   npm install -g ngrok");
  console.log("   OR");
  console.log("   npx ngrok http", PORT);
  process.exit(1);
});

// Handle termination
process.on("SIGINT", () => {
  console.log("\n\n🛑 Closing tunnel...");
  ngrok.kill();
  process.exit(0);
});

process.on("SIGTERM", () => {
  ngrok.kill();
  process.exit(0);
});
