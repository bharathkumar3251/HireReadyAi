import DashboardLayout from "@/components/DashboardLayout";
import { Wand2 } from "lucide-react";

export default function ResumeOptimizer() {
  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto glass-card p-8 text-center">
        <div className="inline-flex p-3 rounded-2xl bg-primary/10 mb-4">
          <Wand2 className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-2xl font-display font-bold text-foreground mb-2">AI Resume Optimizer</h1>
        <p className="text-muted-foreground mb-4">
          Automatically rewrites your summary, skills, projects and keywords to lift your resume score toward
          100% and lets you download the optimized version.
        </p>
        <p className="text-xs text-muted-foreground">
          Scheduled for <strong>Phase 2</strong>. Will be wired to the same real resume record you build in the
          Resume Builder — no mock scores will be shown before then.
        </p>
      </div>
    </DashboardLayout>
  );
}
