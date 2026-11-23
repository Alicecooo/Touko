import { Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/workspace/app-shell";
import { useToukoMailNotifications } from "@/components/workspace/email-notifications";
import { useOnboardRedirect } from "@/lib/onboard";

export function AppLayout() {
  useOnboardRedirect();
  useToukoMailNotifications();
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
