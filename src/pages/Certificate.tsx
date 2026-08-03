import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { FileText, Download, Printer, CheckCircle, XCircle, Award, Loader2, Shield } from "lucide-react";

interface StudentData {
  profile: any;
  interviewScore: number;
  interviewCount: number;
  codingScore: number;
  codingSolved: number;
  aptitudeScore: number;
  aptitudeTests: number;
  resumeScore: number;
  resumeCount: number;
  skills: string[];
  decision: string | null;
  eligible: boolean;
}

export default function Certificate() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) fetchAllData();
  }, [user]);

  const fetchAllData = async () => {
    if (!user) return;
    setLoading(true);

    const [profileRes, interviewsRes, codingRes, aptitudeRes, resumeRes, resumeAnalysisRes, decisionRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).single(),
      supabase.from("interview_sessions").select("overall_score, status").eq("user_id", user.id),
      supabase.from("coding_submissions").select("score, status, problem_id").eq("user_id", user.id),
      supabase.from("aptitude_sessions").select("score, status").eq("user_id", user.id).eq("status", "completed"),
      supabase.from("resumes").select("id").eq("user_id", user.id),
      supabase.from("resume_analyses").select("ats_score").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1),
      supabase.from("candidate_decisions").select("decision").eq("student_user_id", user.id).limit(1),
    ]);

    const profile = profileRes.data;
    const interviews = interviewsRes.data || [];
    const coding = codingRes.data || [];
    const aptitude = (aptitudeRes.data as any[]) || [];

    const completedInterviews = interviews.filter(i => i.overall_score);
    const interviewScore = completedInterviews.length
      ? Math.round(completedInterviews.reduce((a, b) => a + (b.overall_score || 0), 0) / completedInterviews.length)
      : 0;

    // Coding Challenge performance: take BEST score per problem, then average across attempted problems
    const bestPerProblem = new Map<string, number>();
    coding.forEach((c: any) => {
      const pid = c.problem_id || "unknown";
      const s = c.score || 0;
      if (!bestPerProblem.has(pid) || (bestPerProblem.get(pid) ?? 0) < s) {
        bestPerProblem.set(pid, s);
      }
    });
    const bestScores = Array.from(bestPerProblem.values());
    const codingScore = bestScores.length ? Math.round(bestScores.reduce((a, b) => a + b, 0) / bestScores.length) : 0;
    const codingSolved = bestScores.filter(s => s >= 70).length;

    const aptitudeScore = aptitude.length ? Math.round(aptitude.reduce((a: number, b: any) => a + (b.score || 0), 0) / aptitude.length) : 0;

    const resumeScore = (resumeAnalysisRes.data as any[])?.[0]?.ats_score || (resumeRes.data?.length ? 50 : 0);

    const decision = (decisionRes.data as any[])?.[0]?.decision || null;

    const eligible = interviewScore >= 50 && codingScore >= 50 && aptitudeScore >= 40 && resumeScore >= 50;

    setData({
      profile,
      interviewScore,
      interviewCount: completedInterviews.length,
      codingScore,
      codingSolved,
      aptitudeScore,
      aptitudeTests: aptitude.length,
      resumeScore,
      resumeCount: resumeRes.data?.length || 0,
      skills: profile?.skills || [],
      decision,
      eligible,
    });
    setLoading(false);
  };

  const handlePrint = () => {
    if (!printRef.current) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
      <head><title>HireReadyAI Certificate - ${data?.profile?.full_name}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a2e; padding: 40px; line-height: 1.6; }
        .header { text-align: center; border-bottom: 3px solid #0891b2; padding-bottom: 20px; margin-bottom: 24px; }
        .header h1 { font-size: 28px; color: #0891b2; margin-bottom: 4px; }
        .header p { font-size: 13px; color: #666; }
        .badge { display: inline-block; background: #0891b2; color: white; padding: 4px 12px; border-radius: 20px; font-size: 11px; margin-top: 8px; }
        .section { margin-bottom: 20px; }
        .section h2 { font-size: 16px; color: #0891b2; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 1px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .metric { background: #f8fafc; padding: 10px; border-radius: 6px; text-align: center; }
        .metric .score { font-size: 24px; font-weight: 700; color: #0891b2; }
        .metric .label { font-size: 11px; color: #666; }
        .skills { display: flex; flex-wrap: wrap; gap: 6px; }
        .skill { background: #e0f2fe; color: #0369a1; padding: 3px 10px; border-radius: 12px; font-size: 12px; }
        .status { padding: 6px 16px; border-radius: 20px; font-weight: 600; font-size: 13px; display: inline-block; }
        .eligible { background: #d1fae5; color: #065f46; }
        .not-eligible { background: #fee2e2; color: #991b1b; }
        .footer { text-align: center; margin-top: 30px; padding-top: 15px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #999; }
        @media print { body { padding: 20px; } }
      </style>
      </head>
      <body>
        ${printRef.current.innerHTML}
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  if (!data) return <DashboardLayout><p className="text-muted-foreground">No data available.</p></DashboardLayout>;

  // Weighted readiness: Resume 20%, Interview 35%, Coding Challenge 30%, Aptitude 15%
  const readinessScore = Math.round((data.resumeScore * 0.20) + (data.interviewScore * 0.35) + (data.codingScore * 0.30) + (data.aptitudeScore * 0.15));
  const certificateId = `HRAI-${user?.id.split("-")[0].toUpperCase()}-${new Date().getFullYear()}`;
  const verifyUrl = `${window.location.origin}/verify/${certificateId}`;

  useEffect(() => {
    if (data && data.eligible) {
      const saveCertificate = async () => {
        const { data: existing } = await supabase
          .from("hireready_certificates")
          .select("id")
          .eq("user_id", user?.id)
          .single();
          
        const certData = {
          user_id: user?.id,
          overall_score: readinessScore,
          readiness_badge: readinessScore >= 90 ? 'Platinum' : readinessScore >= 80 ? 'Gold' : readinessScore >= 70 ? 'Silver' : 'Bronze',
          certificate_number: certificateId,
          resume_score: data.resumeScore,
          interview_score: data.interviewScore,
          coding_score: data.codingScore,
          aptitude_score: data.aptitudeScore,
        };

        if (existing) {
          await supabase.from("hireready_certificates").update(certData).eq("id", existing.id);
        } else {
          await supabase.from("hireready_certificates").insert(certData);
        }
      };
      saveCertificate();
    }
  }, [data?.eligible, readinessScore]);

  const EligibilityItem = ({ label, passed }: { label: string; passed: boolean }) => (
    <div className="flex items-center gap-2">
      {passed ? <CheckCircle className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-destructive" />}
      <span className={`text-sm ${passed ? "text-foreground" : "text-muted-foreground"}`}>{label}</span>
    </div>
  );

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Eligibility check */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-display font-bold text-foreground flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" /> Eligibility Check
            </h2>
            <span className={`text-sm font-semibold px-3 py-1 rounded-full ${data.eligible ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
              {data.eligible ? "✓ Eligible" : "✗ Not Yet Eligible"}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <EligibilityItem label={`Interview: ${data.interviewScore}% (≥50%)`} passed={data.interviewScore >= 50} />
            <EligibilityItem label={`Coding Challenge: ${data.codingScore}% (≥50%)`} passed={data.codingScore >= 50} />
            <EligibilityItem label={`Aptitude: ${data.aptitudeScore}% (≥40%)`} passed={data.aptitudeScore >= 40} />
            <EligibilityItem label={`Resume ATS: ${data.resumeScore}% (≥50%)`} passed={data.resumeScore >= 50} />
          </div>
          {!data.eligible && (
            <p className="text-sm text-muted-foreground">Complete all requirements to unlock your HireReadyAI Certificate.</p>
          )}
        </div>

        {/* Scores overview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="glass-card p-4 text-center">
            <p className="text-3xl font-display font-bold text-primary">{readinessScore}%</p>
            <p className="text-xs text-muted-foreground">Overall Readiness</p>
          </div>
          <div className="glass-card p-4 text-center">
            <p className="text-3xl font-display font-bold text-foreground">{data.interviewScore}%</p>
            <p className="text-xs text-muted-foreground">Interview Score</p>
          </div>
          <div className="glass-card p-4 text-center">
            <p className="text-3xl font-display font-bold text-foreground">{data.codingScore}%</p>
            <p className="text-xs text-muted-foreground">Coding Challenge</p>
          </div>
          <div className="glass-card p-4 text-center">
            <p className="text-3xl font-display font-bold text-foreground">{data.aptitudeScore}%</p>
            <p className="text-xs text-muted-foreground">Aptitude Score</p>
          </div>
          <div className="glass-card p-4 text-center">
            <p className="text-3xl font-display font-bold text-foreground">{data.resumeScore}%</p>
            <p className="text-xs text-muted-foreground">Resume Score</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-between items-center">
          <Button onClick={handlePrint} disabled={!data.eligible} className="gradient-bg text-primary-foreground w-48">
            <Download className="h-4 w-4 mr-2" /> Download PDF
          </Button>
          <Button onClick={handlePrint} disabled={!data.eligible} variant="outline">
            <Printer className="h-4 w-4 mr-2" /> Print Resume
          </Button>
        </div>

        {/* PDF Preview */}
        <div className="glass-card p-6">
          <h3 className="text-lg font-display font-semibold text-foreground mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" /> Certificate Preview
          </h3>
          <div
            ref={printRef}
            className={`relative p-10 bg-white border border-gray-200 rounded-xl overflow-hidden transition-all duration-300 ${!data.eligible ? 'opacity-30 pointer-events-none grayscale' : 'shadow-xl'}`}
            style={{ minHeight: "800px" }}
          >
            {/* Certificate Design */}
            <div className="absolute top-0 left-0 w-full h-4 bg-gradient-to-r from-primary via-secondary to-primary" />
            
            <div className="header text-center mb-10 pt-4">
              <div className="inline-flex items-center justify-center p-3 rounded-full bg-primary/10 mb-4">
                <Award className="h-10 w-10 text-primary" />
              </div>
              <h1 className="text-4xl font-display font-bold text-gray-900 mb-2">HireReadyAI Certificate</h1>
              <p className="text-sm text-gray-500 uppercase tracking-widest font-semibold">Verified Placement Readiness</p>
            </div>

            <div className="text-center mb-10">
              <p className="text-lg text-gray-600 mb-2">This is to certify that</p>
              <h2 className="text-3xl font-bold text-primary italic mb-2 border-b-2 border-primary/20 inline-block pb-2 px-10">{data.profile?.full_name || "Student Name"}</h2>
              <p className="text-gray-600 mt-2">has successfully completed all rigorous assessments</p>
              <p className="text-gray-600">and achieved a readiness score of</p>
              <div className="mt-4 inline-block bg-primary text-white text-4xl font-bold py-3 px-8 rounded-full shadow-lg">
                {readinessScore}%
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-12 gap-y-6 mb-10 px-8">
              <div className="section">
                <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider border-b border-gray-200 pb-2 mb-4">Performance Breakdown</h2>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-medium">Technical Interview</span>
                    <span className="font-bold text-gray-900">{data.interviewScore}%</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-medium">Coding Challenge</span>
                    <span className="font-bold text-gray-900">{data.codingScore}%</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-medium">Aptitude Test</span>
                    <span className="font-bold text-gray-900">{data.aptitudeScore}%</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-medium">Resume Quality</span>
                    <span className="font-bold text-gray-900">{data.resumeScore}%</span>
                  </div>
                </div>
              </div>

              <div className="section">
                <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider border-b border-gray-200 pb-2 mb-4">Verified Skills</h2>
                <div className="skills flex flex-wrap gap-2">
                  {data.skills && data.skills.length > 0 ? data.skills.slice(0, 15).map((skill, i) => (
                    <span key={i} className="skill px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium border border-gray-200">{skill}</span>
                  )) : <p className="text-gray-500 text-sm">No skills verified yet.</p>}
                </div>
              </div>
            </div>

            <div className="mt-auto border-t border-gray-200 pt-8 flex justify-between items-end px-8">
              <div>
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">Certificate ID</p>
                <p className="text-sm font-mono text-gray-700 font-bold">{certificateId}</p>
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wider mt-4 mb-1">Date Issued</p>
                <p className="text-sm text-gray-700 font-medium">{new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
              
              <div className="text-center flex flex-col items-center">
                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(verifyUrl)}&color=0891b2`} alt="QR Code" className="w-24 h-24 mb-2 p-1 border border-gray-200 rounded" />
                <p className="text-[10px] text-gray-400 uppercase tracking-widest">Scan to Verify</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
