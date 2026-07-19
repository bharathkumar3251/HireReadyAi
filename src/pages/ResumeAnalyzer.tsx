import DashboardLayout from "@/components/DashboardLayout";
import { Sparkles } from "lucide-react";

export default function ResumeAnalyzer() {
  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto glass-card p-8 text-center">
        <div className="inline-flex p-3 rounded-2xl bg-primary/10 mb-4">
          <Sparkles className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-2xl font-display font-bold text-foreground mb-2">AI Resume Analyzer</h1>
        <p className="text-muted-foreground mb-4">
          This module analyses your uploaded/built resume for ATS score, keyword gaps, missing skills, weak
          sections and industry-standard comparison.
        </p>
        <p className="text-xs text-muted-foreground">
          Scheduled for <strong>Phase 2</strong> of the platform upgrade. Backend function, tables and UI will be
          wired in the next iteration — no placeholder scores will be shown until real analysis is available.
        </p>
      </div>
    </DashboardLayout>
  );
}
