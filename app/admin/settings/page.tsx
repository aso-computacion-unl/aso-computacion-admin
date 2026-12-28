import { updateSiteSettings } from "@/interface/admin/settings/actions";
import { getAdminSiteSettings } from "@/interface/admin/settings/settings-admin-read";

import { AreaHead } from "../_components/area-tabs";
import { SettingsForm } from "./_components/settings-form";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const settings = await getAdminSiteSettings();

  return (
    <div className="ad-page">
      <AreaHead area="pagina" current="/admin/settings" role="ADMIN" />
      <SettingsForm
        action={updateSiteSettings}
        initialValues={settings ? { tagline: settings.tagline, description: settings.description, about: settings.about } : undefined}
      />
    </div>
  );
}
