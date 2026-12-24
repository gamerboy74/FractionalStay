import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?from=/account");
  }

  return (
    <div className="py-6 px-4 max-w-6xl mx-auto min-h-[calc(100vh-140px)]">
      {children}
    </div>
  );
}
