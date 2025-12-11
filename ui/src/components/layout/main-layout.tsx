import { Outlet } from "react-router-dom";
import { Header } from "@/components/layout/header";
import { Toaster } from "@/components/ui/toaster";

export function MainLayout() {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      <main className="flex-1 flex flex-col overflow-hidden">
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}
