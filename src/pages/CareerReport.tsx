import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { LineChart, Sparkles, Target, Briefcase, GraduationCap, ChevronRight, TrendingUp, AlertTriangle, BookOpen, Clock, Loader2 } from "lucide-react";

export default function CareerReport() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (user) fetchReport();
  }, [user]);

  const fetchReport = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("career_reports")
      .select("*")
      .eq("user_id", user?.id)
      .order("created_at", { ascending: false })
      .limit(1);
    
    if (data && data.length > 0) {
      setReport(data[0]);
    }
    setLoading(false);
  };

  const generateReport = async () => {
    if (!user) return;
    setGenerating(true);
    
    try {
      const { data, error } = await supabase.functions.invoke("generate-career-report", {
        body: { userId: user.id },
      });

      if (error) throw error;
      
      setReport(data.report);
      toast({
        title: "Report Generated!",
        description: "Your personalized AI Career Report is ready.",
      });
    } catch (error: any) {
      toast({
        title: "Generation Failed",
        description: error.message || "Could not generate report. Make sure you have completed some modules.",
        variant: "destructive"
      });
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center items-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  if (!report) {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto glass-card p-10 text-center space-y-6">
          <div className="inline-flex p-4 rounded-full bg-primary/10 mb-2">
            <LineChart className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-3xl font-display font-bold text-foreground">AI Career Advisor</h1>
          <p className="text-muted-foreground">
            Generate a comprehensive career report combining your Resume, Interview, Coding, and Aptitude performance. Get highly personalized recommendations, domain suitability, and a learning roadmap.
          </p>
          <Button 
            onClick={generateReport} 
            disabled={generating}
            className="w-full sm:w-auto gradient-bg text-primary-foreground font-semibold px-8"
          >
            {generating ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Analyzing Performance...</>
            ) : (
              <><Sparkles className="h-4 w-4 mr-2" /> Generate My Career Report</>
            )}
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between glass-card p-6 border-l-4 border-l-primary">
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> AI Career Report
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Generated on {new Date(report.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Placement Probability</p>
              <p className="text-2xl font-bold text-primary">{report.estimated_placement_probability}</p>
            </div>
            <div className="h-10 w-px bg-border"></div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Salary Prediction</p>
              <p className="text-lg font-bold text-success">{report.salary_prediction}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-card p-5 space-y-4">
            <div className="flex items-center gap-2 text-foreground font-semibold pb-2 border-b border-border">
              <Target className="h-4 w-4 text-primary" /> Career Readiness
            </div>
            <p className="text-lg font-bold">{report.career_readiness}</p>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Domain Suitability</p>
              <p className="text-sm font-medium">{report.domain_suitability}</p>
            </div>
          </div>
          
          <div className="glass-card p-5 space-y-4">
            <div className="flex items-center gap-2 text-foreground font-semibold pb-2 border-b border-border">
              <TrendingUp className="h-4 w-4 text-success" /> Key Strengths
            </div>
            <ul className="space-y-2">
              {report.strengths?.map((s: string, i: number) => (
                <li key={i} className="text-sm flex items-start gap-2">
                  <div className="mt-1 w-1.5 h-1.5 rounded-full bg-success shrink-0" />
                  <span className="text-muted-foreground">{s}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="glass-card p-5 space-y-4">
            <div className="flex items-center gap-2 text-foreground font-semibold pb-2 border-b border-border">
              <AlertTriangle className="h-4 w-4 text-destructive" /> Areas to Improve
            </div>
            <ul className="space-y-2">
              {report.weaknesses?.map((w: string, i: number) => (
                <li key={i} className="text-sm flex items-start gap-2">
                  <div className="mt-1 w-1.5 h-1.5 rounded-full bg-destructive shrink-0" />
                  <span className="text-muted-foreground">{w}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass-card p-6 space-y-4">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-primary" /> Technical & Coding Analysis
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{report.technical_analysis}</p>
            <p className="text-sm text-muted-foreground leading-relaxed">{report.coding_analysis}</p>
          </div>
          
          <div className="glass-card p-6 space-y-4">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-primary" /> Interview & Soft Skills
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{report.interview_analysis}</p>
            <p className="text-sm text-muted-foreground leading-relaxed">{report.communication_analysis}</p>
          </div>
        </div>

        <div className="glass-card p-6">
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-6">
            <BookOpen className="h-4 w-4 text-primary" /> Learning Roadmap
          </h3>
          <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
            {report.learning_roadmap?.map((item: any, i: number) => (
              <div key={i} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-background bg-primary/20 text-primary font-bold shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                  {item.month}
                </div>
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] glass-card p-4 rounded-xl">
                  <h4 className="font-semibold text-foreground text-sm mb-1">{item.focus}</h4>
                  <ul className="space-y-1">
                    {item.goals?.map((g: string, j: number) => (
                      <li key={j} className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <ChevronRight className="h-3 w-3 text-primary" /> {g}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-card p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">Target Companies</h3>
            <div className="flex flex-wrap gap-2 pt-1">
              {report.company_recommendations?.map((c: string, i: number) => (
                <span key={i} className="px-2 py-1 bg-secondary/50 rounded text-xs font-medium">{c}</span>
              ))}
            </div>
          </div>
          
          <div className="glass-card p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">Actionable Advice</h3>
            <ul className="space-y-2 pt-1">
              {report.ai_suggestions?.map((s: string, i: number) => (
                <li key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                  <ChevronRight className="h-3 w-3 text-primary shrink-0 mt-0.5" /> <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
          
          <div className="glass-card p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">Final Verdict</h3>
            <p className="text-sm text-foreground italic mt-2 border-l-2 border-primary pl-3">
              "{report.final_verdict}"
            </p>
          </div>
        </div>
        
        <div className="flex justify-end pt-4">
          <Button onClick={generateReport} disabled={generating} variant="outline" className="w-full sm:w-auto">
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Clock className="h-4 w-4 mr-2" />}
            Regenerate Report
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
