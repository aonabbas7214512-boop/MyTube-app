import { AppShell } from "@/components/layout/AppShell";
import { OfflineVaultView } from "@/components/vault/OfflineVaultView";

export default function VaultPage() {
  return (
    <AppShell>
      <OfflineVaultView />
    </AppShell>
  );
}
