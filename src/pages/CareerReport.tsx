import DashboardLayout from "@/components/DashboardLayout";
import { LineChart } from "lucide-react";

export default function CareerReport() {
  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto glass-card p-8 text-center">
        <div className="inline-flex p-3 rounded-2xl bg-primary/10 mb-4">
          <LineChart className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-2xl font-display font-bold text-foreground mb-2">Career Report</h1>
        <p className="text-muted-foreground mb-4">
          One consolidated report combining Resume, Interview, Coding and Aptitude data plus AI
          recommendations, company eligibility and a personalised learning roadmap.
        </p>
        <p className="text-xs text-muted-foreground">
          Scheduled for <strong>Phase 4</strong>. It will read from your real submissions, sessions and
          resumes — never from mock data.
        </p>
      </div>
    </DashboardLayout>
  );
}
