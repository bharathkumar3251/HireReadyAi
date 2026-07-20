import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Sparkles, Loader2, FileText, AlertCircle, CheckCircle2, Wand2 } from "lucide-react";

interface AnalysisResult {
  ats_score: number;
  formatting_score: number;
  keyword_score: number;
  content_score: number;
  strengths: string[];
  weaknesses: string[];
  missing_keywords: string[];
  suggestions: string[];
  gap_analysis: {
    missing_sections?: string[];
    weak_sections?: string[];
    industry_benchmark?: string;
  };
}

export default function ResumeAnalyzer() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [resume, setResume] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analysisId, setAnalysisId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!user) return;
      const { data } = await supabase
        .from("resumes")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      setResume(data);

      const { data: lastAnalysis } = await (supabase as any)
        .from("resume_analyses")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (lastAnalysis) {
        setResult({
          ats_score: lastAnalysis.ats_score,
          formatting_score: lastAnalysis.formatting_score,
          keyword_score: lastAnalysis.keyword_score,
          content_score: lastAnalysis.content_score,
          strengths: lastAnalysis.strengths || [],
          weaknesses: lastAnalysis.weaknesses || [],
          missing_keywords: lastAnalysis.missing_keywords || [],
          suggestions: lastAnalysis.suggestions || [],
          gap_analysis: lastAnalysis.gap_analysis || {},
        });
        setAnalysisId(lastAnalysis.id);
      }
      setLoading(false);
    })();
  }, [user]);

  const runAnalysis = async () => {
    if (!resume?.resume_data || Object.keys(resume.resume_data).length === 0) {
      toast({
        title: "No resume found",
        description: "Build your resume first before running the analyzer.",
        variant: "destructive",
      });
      return;
    }
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("resume-intelligence", {
        body: { action: "analyze", resumeData: resume.resume_data },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setResult(data as AnalysisResult);

      const { data: inserted } = await (supabase as any)
        .from("resume_analyses")
        .insert({
          user_id: user!.id,
          resume_id: resume.id,
          domain: resume.resume_data?.domain,
          ats_score: (data as any).ats_score ?? 0,
          formatting_score: (data as any).formatting_score ?? 0,
          keyword_score: (data as any).keyword_score ?? 0,
          content_score: (data as any).content_score ?? 0,
          strengths: (data as any).strengths ?? [],
          weaknesses: (data as any).weaknesses ?? [],
          missing_keywords: (data as any).missing_keywords ?? [],
          suggestions: (data as any).suggestions ?? [],
          gap_analysis: (data as any).gap_analysis ?? {},
        })
        .select("id")
        .single();
      if (inserted?.id) setAnalysisId(inserted.id);

      toast({ title: "Analysis complete", description: "Your resume has been scored." });
    } catch (e: any) {
      toast({
        title: "Analysis failed",
        description: e?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setRunning(false);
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
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <h1 className="text-2xl font-display font-bold text-foreground">AI Resume Analyzer</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              ATS score, formatting, keyword coverage and gap analysis for your latest resume.
            </p>
          </div>
          <div className="flex gap-2">
            {!resume && (
              <Button variant="outline" onClick={() => navigate("/resume-builder")}>
                <FileText className="h-4 w-4 mr-2" /> Build Resume
              </Button>
            )}
            <Button onClick={runAnalysis} disabled={running || !resume}>
              {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
              {result ? "Re-run Analysis" : "Analyze Resume"}
            </Button>
          </div>
        </div>

        {!result && (
          <div className="glass-card p-8 text-center text-muted-foreground">
            {resume
              ? "Click Analyze Resume to score your latest resume with AI."
              : "You haven't built a resume yet. Head to the Resume Builder first."}
          </div>
        )}

        {result && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <ScoreCard label="ATS Score" value={result.ats_score} accent />
              <ScoreCard label="Formatting" value={result.formatting_score} />
              <ScoreCard label="Keywords" value={result.keyword_score} />
              <ScoreCard label="Content" value={result.content_score} />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <ListCard
                title="Strengths"
                icon={<CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                items={result.strengths}
              />
              <ListCard
                title="Weaknesses"
                icon={<AlertCircle className="h-4 w-4 text-amber-500" />}
                items={result.weaknesses}
              />
            </div>

            <div className="glass-card p-6">
              <h3 className="font-semibold mb-3 text-foreground">Missing Keywords</h3>
              {result.missing_keywords.length ? (
                <div className="flex flex-wrap gap-2">
                  {result.missing_keywords.map((k) => (
                    <span
                      key={k}
                      className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20"
                    >
                      {k}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No critical keywords missing. Nice.</p>
              )}
            </div>

            <ListCard
              title="Actionable Suggestions"
              icon={<Sparkles className="h-4 w-4 text-primary" />}
              items={result.suggestions}
            />

            {result.gap_analysis && (
              <div className="glass-card p-6 space-y-3">
                <h3 className="font-semibold text-foreground">Gap Analysis</h3>
                {result.gap_analysis.industry_benchmark && (
                  <p className="text-sm text-muted-foreground">
                    <strong className="text-foreground">Benchmark:</strong>{" "}
                    {result.gap_analysis.industry_benchmark}
                  </p>
                )}
                {result.gap_analysis.missing_sections?.length ? (
                  <div className="text-sm">
                    <span className="text-foreground font-medium">Missing sections: </span>
                    <span className="text-muted-foreground">
                      {result.gap_analysis.missing_sections.join(", ")}
                    </span>
                  </div>
                ) : null}
                {result.gap_analysis.weak_sections?.length ? (
                  <div className="text-sm">
                    <span className="text-foreground font-medium">Weak sections: </span>
                    <span className="text-muted-foreground">
                      {result.gap_analysis.weak_sections.join(", ")}
                    </span>
                  </div>
                ) : null}
              </div>
            )}

            <div className="glass-card p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h3 className="font-semibold text-foreground">Ready to boost your score?</h3>
                <p className="text-sm text-muted-foreground">
                  The AI Optimizer will rewrite weak sections and add missing keywords.
                </p>
              </div>
              <Button onClick={() => navigate("/resume-optimizer")}>
                <Wand2 className="h-4 w-4 mr-2" /> Open Optimizer
              </Button>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

function ScoreCard({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="glass-card p-4">
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className={`text-3xl font-display font-bold ${accent ? "text-primary" : "text-foreground"}`}>
        {value}
        <span className="text-sm text-muted-foreground font-normal">/100</span>
      </div>
      <Progress value={value} className="mt-2 h-1.5" />
    </div>
  );
}

function ListCard({
  title,
  icon,
  items,
}: {
  title: string;
  icon: React.ReactNode;
  items: string[];
}) {
  return (
    <div className="glass-card p-6">
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <h3 className="font-semibold text-foreground">{title}</h3>
      </div>
      {items?.length ? (
        <ul className="space-y-2 text-sm text-muted-foreground list-disc list-inside">
          {items.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Nothing to report.</p>
      )}
    </div>
  );
}
