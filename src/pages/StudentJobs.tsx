import DashboardLayout from "@/components/DashboardLayout";
import JourneyGate from "@/components/JourneyGate";
import { Briefcase } from "lucide-react";

export default function StudentJobs() {
  return (
    <DashboardLayout>
      <JourneyGate>
        <div className="max-w-3xl mx-auto glass-card p-8 text-center">
          <div className="inline-flex p-3 rounded-2xl bg-info/10 mb-4">
            <Briefcase className="h-6 w-6 text-info" />
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Jobs</h1>
          <p className="text-muted-foreground mb-4">
            You've completed the mandatory journey. Job listings from recruiters, gated by your real
            HireReady score, arrive in <strong>Phase 5</strong>.
          </p>
          <p className="text-xs text-muted-foreground">
            No dummy listings are shown. Real listings from the <code>job_listings</code> table will appear
            here once the eligibility layer is wired.
          </p>
        </div>
      </JourneyGate>
    </DashboardLayout>
  );
}
