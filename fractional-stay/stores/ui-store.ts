import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

interface UIState {
  sidebarOpen: boolean;
  mobileMenuOpen: boolean;
  searchModalOpen: boolean;
}

interface UIActions {
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setSearchModalOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState & UIActions>()(
  immer((set) => ({
    sidebarOpen: true,
    mobileMenuOpen: false,
    searchModalOpen: false,
    setSidebarOpen: (open) => set((s) => { s.sidebarOpen = open; }),
    toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
    setMobileMenuOpen: (open) => set((s) => { s.mobileMenuOpen = open; }),
    setSearchModalOpen: (open) => set((s) => { s.searchModalOpen = open; }),
  }))
);
