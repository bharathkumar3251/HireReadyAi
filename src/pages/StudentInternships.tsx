import DashboardLayout from "@/components/DashboardLayout";
import JourneyGate from "@/components/JourneyGate";
import { GraduationCap } from "lucide-react";

export default function StudentInternships() {
  return (
    <DashboardLayout>
      <JourneyGate>
        <div className="max-w-3xl mx-auto glass-card p-8 text-center">
          <div className="inline-flex p-3 rounded-2xl bg-info/10 mb-4">
            <GraduationCap className="h-6 w-6 text-info" />
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Internships</h1>
          <p className="text-muted-foreground mb-4">
            Internships (remote / onsite / hybrid, paid / unpaid) arrive in <strong>Phase 5</strong> and will
            share the same eligibility gating as Jobs.
          </p>
          <p className="text-xs text-muted-foreground">No dummy internships are shown.</p>
        </div>
      </JourneyGate>
    </DashboardLayout>
  );
}
