import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Wand2, Loader2, ArrowRight, Check, FileText } from "lucide-react";

interface OptimizeResult {
  before_score: number;
  after_score: number;
  optimized_summary: string;
  optimized_skills: string;
  optimized_projects: string;
  optimized_experience: string;
  added_keywords: string[];
  change_notes: string[];
}

export default function ResumeOptimizer() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [applying, setApplying] = useState(false);
  const [resume, setResume] = useState<any | null>(null);
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [optId, setOptId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!user) return;
      const { data: r } = await supabase
        .from("resumes")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      setResume(r);

      const { data: a } = await (supabase as any)
        .from("resume_analyses")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      setAnalysis(a);

      const { data: last } = await (supabase as any)
        .from("resume_optimizations")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (last) {
        setResult({
          before_score: last.before_score,
          after_score: last.after_score,
          optimized_summary: last.optimized_summary || "",
          optimized_skills: last.optimized_skills || "",
          optimized_projects: last.optimized_projects || "",
          optimized_experience: last.optimized_experience || "",
          added_keywords: last.added_keywords || [],
          change_notes: last.change_notes || [],
        });
        setOptId(last.id);
      }
      setLoading(false);
    })();
  }, [user]);

  const runOptimize = async () => {
    if (!resume?.resume_data) {
      toast({ title: "Build a resume first", variant: "destructive" });
      return;
    }
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("resume-intelligence", {
        body: { action: "optimize", resumeData: resume.resume_data, analysis: analysis ?? null },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setResult(data as OptimizeResult);

      const { data: inserted } = await (supabase as any)
        .from("resume_optimizations")
        .insert({
          user_id: user!.id,
          resume_id: resume.id,
          analysis_id: analysis?.id ?? null,
          before_score: (data as any).before_score ?? 0,
          after_score: (data as any).after_score ?? 0,
          optimized_summary: (data as any).optimized_summary,
          optimized_skills: (data as any).optimized_skills,
          optimized_projects: (data as any).optimized_projects,
          optimized_experience: (data as any).optimized_experience,
          added_keywords: (data as any).added_keywords ?? [],
          change_notes: (data as any).change_notes ?? [],
        })
        .select("id")
        .single();
      if (inserted?.id) setOptId(inserted.id);

      toast({ title: "Optimization complete" });
    } catch (e: any) {
      toast({ title: "Optimization failed", description: e?.message, variant: "destructive" });
    } finally {
      setRunning(false);
    }
  };

  const applyToResume = async () => {
    if (!result || !resume) return;
    setApplying(true);
    try {
      const updated = {
        ...resume.resume_data,
        summary: result.optimized_summary || resume.resume_data.summary,
        skills: result.optimized_skills || resume.resume_data.skills,
        projects: result.optimized_projects || resume.resume_data.projects,
        experience: result.optimized_experience || resume.resume_data.experience,
      };
      const { error } = await supabase
        .from("resumes")
        .update({ resume_data: updated })
        .eq("id", resume.id);
      if (error) throw error;
      if (optId) {
        await (supabase as any)
          .from("resume_optimizations")
          .update({ applied: true })
          .eq("id", optId);
      }
      setResume({ ...resume, resume_data: updated });
      toast({ title: "Applied to your resume", description: "Open the Resume Builder to review." });
    } catch (e: any) {
      toast({ title: "Failed to apply", description: e?.message, variant: "destructive" });
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="glass-card p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="p-2 rounded-xl bg-primary/10">
                <Wand2 className="h-5 w-5 text-primary" />
              </div>
              <h1 className="text-2xl font-display font-bold text-foreground">AI Resume Optimizer</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Rewrites your summary, skills, projects and experience to lift your ATS score.
            </p>
          </div>
          <div className="flex gap-2">
            {!resume && (
              <Button variant="outline" onClick={() => navigate("/resume-builder")}>
                <FileText className="h-4 w-4 mr-2" /> Build Resume
              </Button>
            )}
            <Button onClick={runOptimize} disabled={running || !resume}>
              {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
              {result ? "Re-run Optimizer" : "Optimize Resume"}
            </Button>
          </div>
        </div>

        {!result && (
          <div className="glass-card p-8 text-center text-muted-foreground">
            {resume
              ? "Click Optimize Resume to generate an ATS-boosted rewrite."
              : "Build your resume first, then come back to optimize it."}
          </div>
        )}

        {result && (
          <>
            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-xs text-muted-foreground">Estimated ATS score</div>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-2xl font-display font-bold text-muted-foreground line-through">
                      {result.before_score}
                    </span>
                    <ArrowRight className="h-5 w-5 text-primary" />
                    <span className="text-3xl font-display font-bold text-primary">
                      {result.after_score}
                    </span>
                  </div>
                </div>
                <Button onClick={applyToResume} disabled={applying}>
                  {applying ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4 mr-2" />
                  )}
                  Apply to My Resume
                </Button>
              </div>
              <Progress value={result.after_score} className="h-2" />
            </div>

            <SectionEditor label="Optimized Summary" value={result.optimized_summary} />
            <SectionEditor label="Optimized Skills" value={result.optimized_skills} />
            <SectionEditor label="Optimized Projects" value={result.optimized_projects} rows={6} />
            <SectionEditor label="Optimized Experience" value={result.optimized_experience} rows={6} />

            {result.added_keywords?.length ? (
              <div className="glass-card p-6">
                <h3 className="font-semibold text-foreground mb-3">Added Keywords</h3>
                <div className="flex flex-wrap gap-2">
                  {result.added_keywords.map((k) => (
                    <span
                      key={k}
                      className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                    >
                      + {k}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {result.change_notes?.length ? (
              <div className="glass-card p-6">
                <h3 className="font-semibold text-foreground mb-3">What Changed</h3>
                <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1">
                  {result.change_notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

function SectionEditor({ label, value, rows = 3 }: { label: string; value: string; rows?: number }) {
  return (
    <div className="glass-card p-6">
      <h3 className="font-semibold text-foreground mb-2">{label}</h3>
      <Textarea readOnly value={value} rows={rows} className="bg-background/40" />
    </div>
  );
}
