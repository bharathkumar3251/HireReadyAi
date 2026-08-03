import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type JourneyStepId =
  | "resume_builder"
  | "resume_analyzer"
  | "resume_optimizer"
  | "mock_interview"
  | "coding_challenge"
  | "aptitude_test"
  | "certificate"
  | "career_report";

export interface JourneyStep {
  id: JourneyStepId;
  label: string;
  path: string;
  completed: boolean;
}

export interface JourneyProgress {
  steps: JourneyStep[];
  completedCount: number;
  totalCount: number;
  allMandatoryComplete: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
}

/**
 * Real journey-progress hook — reads live data from Supabase.
 * New tables (resume_analyses, resume_optimizations) may not exist yet
 * in Phase 1; those checks return `false` gracefully.
 */
export function useJourneyProgress(): JourneyProgress {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [flags, setFlags] = useState<Record<JourneyStepId, boolean>>({
    resume_builder: false,
    resume_analyzer: false,
    resume_optimizer: false,
    mock_interview: false,
    coding_challenge: false,
    aptitude_test: false,
    certificate: false,
    career_report: false,
  });

  const fetch = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);

    const [resumeRes, interviewRes, codingRes, aptitudeRes] = await Promise.all([
      supabase.from("resumes").select("id", { head: true, count: "exact" }).eq("user_id", user.id),
      supabase
        .from("interview_sessions")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", user.id)
        .eq("status", "completed")
        .eq("completed_rounds", 3),
      supabase
        .from("coding_submissions")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", user.id)
        .gt("score", 0),
      supabase
        .from("aptitude_sessions")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", user.id)
        .eq("status", "completed"),
    ]);

    // Optional new tables (Phase 2). Wrapped in try/catch since they may not exist yet.
    let analyzerDone = false;
    let optimizerDone = false;
    try {
      const { count } = await (supabase as any)
        .from("resume_analyses")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", user.id);
      analyzerDone = (count ?? 0) > 0;
    } catch {
      /* table not yet created */
    }
    try {
      const { count } = await (supabase as any)
        .from("resume_optimizations")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", user.id);
      optimizerDone = (count ?? 0) > 0;
    } catch {
      /* table not yet created */
    }

    const resumeDone = (resumeRes.count ?? 0) > 0;
    const interviewDone = (interviewRes.count ?? 0) > 0;
    const codingDone = (codingRes.count ?? 0) > 0;
    const aptitudeDone = (aptitudeRes.count ?? 0) > 0;
    const certificateDone =
      resumeDone && interviewDone && codingDone && aptitudeDone;

    let careerReportDone = false;
    try {
      const { count } = await (supabase as any)
        .from("career_reports")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", user.id);
      careerReportDone = (count ?? 0) > 0;
    } catch {
      /* table not yet created */
    }

    setFlags({
      resume_builder: resumeDone,
      resume_analyzer: analyzerDone,
      resume_optimizer: optimizerDone,
      mock_interview: interviewDone,
      coding_challenge: codingDone,
      aptitude_test: aptitudeDone,
      certificate: certificateDone,
      career_report: careerReportDone,
    });
    setLoading(false);
  };

  useEffect(() => {
    fetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const definitions: Omit<JourneyStep, "completed">[] = [
    { id: "resume_builder", label: "Resume Builder", path: "/resume-builder" },
    { id: "resume_analyzer", label: "AI Resume Analyzer", path: "/resume-analyzer" },
    { id: "resume_optimizer", label: "AI Resume Optimizer", path: "/resume-optimizer" },
    { id: "mock_interview", label: "AI Mock Interview", path: "/mock-interview" },
    { id: "coding_challenge", label: "Coding Challenge", path: "/coding" },
    { id: "aptitude_test", label: "Aptitude Test", path: "/aptitude" },
    { id: "certificate", label: "HireReadyAI Certificate", path: "/certificate" },
    { id: "career_report", label: "Career Report", path: "/career-report" },
  ];

  const steps: JourneyStep[] = definitions.map((d) => ({ ...d, completed: flags[d.id] }));
  const completedCount = steps.filter((s) => s.completed).length;

  return {
    steps,
    completedCount,
    totalCount: steps.length,
    // Mandatory journey before Jobs/Internships = every step except the certificate and career report
    allMandatoryComplete: steps.filter((s) => s.id !== "certificate" && s.id !== "career_report").every((s) => s.completed),
    loading,
    refresh: fetch,
  };
}
