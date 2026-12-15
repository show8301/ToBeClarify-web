"use client";

import {AdminNotificationProvider} from '@/features/admin/notifications/AdminNotificationCenter';
import {useAdminAuth} from '@/features/admin/auth/AdminAuthContext';
import { useEffect } from "react";
import { BgmProvider } from "@/components/bgm/BgmProvider";
import { AdminAuthProvider } from "@/features/admin/auth/AdminAuthContext";
import { AdminImageProcessingProvider } from "@/features/admin/media/AdminImageProcessingProvider.jsx";
import { AdminToastProvider } from "@/features/admin/shared/AdminToastProvider.jsx";
import { AdminToolbarProvider } from "@/features/admin/shared/AdminToolbar";

export default function AdminProviders({ children }: Readonly<{ children: React.ReactNode }>) {
  useEffect(() => {
    let savedTheme = "";
    try {
      savedTheme = window.localStorage.getItem("lucid-dream-admin-theme") || "";
    } catch {
      // Continue with the light theme when browser storage is unavailable.
    }
    document.documentElement.dataset.adminTheme = savedTheme === "dark" ? "dark" : "light";
  }, []);

  return (
    <div className="adminTheme">
      <AdminToastProvider>
        <AdminImageProcessingProvider>
          <AdminAuthProvider>
            <AdminToolbarProvider>
              <AuthenticatedProviders>{children}</AuthenticatedProviders>
            </AdminToolbarProvider>
          </AdminAuthProvider>
        </AdminImageProcessingProvider>
      </AdminToastProvider>
    </div>
  );
}

function AuthenticatedProviders({ children }: { children: React.ReactNode }) {
  const { user } = useAdminAuth();
  if (!user) return children;
  return (
    <AdminNotificationProvider key={user.id}>
      <BgmProvider>{children}</BgmProvider>
    </AdminNotificationProvider>
  );
}
