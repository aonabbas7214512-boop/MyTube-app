import { AppShell } from "@/components/layout/AppShell";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export default function AdminPage() {
  return (
    <AppShell>
      <AdminDashboardView />
    </AppShell>
  );
}
