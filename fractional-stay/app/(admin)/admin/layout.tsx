import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { AdminBottomNav } from "@/components/layout/admin-bottom-nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?from=/admin");
  }
  if (user.app_metadata?.fs_role !== "SUPER_ADMIN") {
    redirect("/");
  }

  return (
    <div className="flex min-h-dvh bg-fs-surface text-fs-ink">
      <AdminSidebar />
      <div className="flex-1 flex flex-col min-w-0 ml-0 lg:ml-64">
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 relative z-10 pt-20 lg:pt-8 max-w-7xl w-full">
          {children}
        </main>
        <AdminBottomNav />
      </div>
    </div>
  );
}
