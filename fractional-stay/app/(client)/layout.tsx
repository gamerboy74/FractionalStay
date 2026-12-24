import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { AnnouncementBanner } from "@/components/layout/announcement-banner";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-[#FFFFFF] min-h-dvh flex flex-col text-fs-ink">
      <AnnouncementBanner />
      <Navbar />
      <main className="relative z-10 flex-1">{children}</main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
}
