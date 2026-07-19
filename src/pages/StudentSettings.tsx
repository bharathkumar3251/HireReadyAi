import DashboardLayout from "@/components/DashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { Settings as SettingsIcon } from "lucide-react";

export default function StudentSettings() {
  const { user, role } = useAuth();
  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto glass-card p-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-primary/10">
            <SettingsIcon className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">Settings</h1>
            <p className="text-sm text-muted-foreground">Account preferences and platform configuration.</p>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between border-b border-border py-2">
            <span className="text-muted-foreground">Email</span>
            <span className="text-foreground font-medium">{user?.email}</span>
          </div>
          <div className="flex justify-between border-b border-border py-2">
            <span className="text-muted-foreground">Role</span>
            <span className="text-foreground font-medium capitalize">{role}</span>
          </div>
        </div>

        <p className="text-xs text-muted-foreground mt-6">
          Notification, theme and privacy controls will be added in a later phase. Editable profile fields
          live under the Profile page.
        </p>
      </div>
    </DashboardLayout>
  );
}
