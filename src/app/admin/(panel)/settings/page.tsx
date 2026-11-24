import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import SettingsForm from "@/components/admin/SettingsForm";

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getSettings();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Newsletter settings</h1>
      <SettingsForm settings={{ ...settings }} />
    </div>
  );
}
