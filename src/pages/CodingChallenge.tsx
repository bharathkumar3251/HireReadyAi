import { useState, useEffect, useRef } from "react";
import Editor from "react-simple-code-editor";
import Prism from "prismjs";
import "prismjs/components/prism-clike";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-python";
import "prismjs/components/prism-c";
import "prismjs/components/prism-cpp";
import "prismjs/components/prism-java";
import "prismjs/themes/prism-tomorrow.css";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  Code, Play, Send, CheckCircle, XCircle, Clock, Trophy, ChevronLeft, Lightbulb,
  Loader2, Flame, Timer, ArrowRight, ListChecks, ShieldAlert, AlertTriangle,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface Problem {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  starter_code: any;
  test_cases: any[];
  hidden_test_cases: any[];
  constraints: string | null;
  hints: string[] | null;
}

const domains = [
  { value: "dsa", label: "DSA — Mixed", icon: "🧠" },
  { value: "arrays", label: "Arrays & Strings", icon: "📊" },
  { value: "linkedlist", label: "Linked Lists", icon: "🔗" },
  { value: "trees", label: "Trees & BSTs", icon: "🌳" },
  { value: "graphs", label: "Graphs", icon: "🕸️" },
  { value: "dp", label: "Dynamic Programming", icon: "⚡" },
  { value: "greedy", label: "Greedy Algorithms", icon: "💎" },
  { value: "recursion", label: "Recursion & Backtracking", icon: "🔄" },
  { value: "math", label: "Math & Number Theory", icon: "➗" },
  { value: "bits", label: "Bit Manipulation", icon: "🧮" },
  { value: "stacks", label: "Stacks & Queues", icon: "📚" },
  { value: "heap", label: "Heaps & Priority Queues", icon: "🏔️" },
  { value: "hashing", label: "Hashing", icon: "#️⃣" },
  { value: "web", label: "Web Development", icon: "🌐" },
  { value: "sql", label: "SQL & Databases", icon: "🗄️" },
  { value: "oop", label: "OOP & Design Patterns", icon: "🏗️" },
  { value: "system", label: "System Design", icon: "⚙️" },
  { value: "logic", label: "Logic & Puzzles", icon: "🧩" },
  { value: "ai", label: "AI / ML Programming", icon: "🤖" },
];

const languages = [
  { value: "javascript", label: "JavaScript", prism: Prism.languages.javascript },
  { value: "python", label: "Python", prism: Prism.languages.python },
  { value: "cpp", label: "C++", prism: Prism.languages.cpp },
  { value: "java", label: "Java", prism: Prism.languages.java },
  { value: "c", label: "C", prism: Prism.languages.c },
];

// Fixed plan: 3 Easy + 4 Medium + 3 Hard = 10
// 9 minutes per problem ≈ 90 minutes total
const TIME_PER_PROBLEM_MIN = 9;

// Anti-cheat: block copy/paste/cut and context menu inside an element
const blockEvents = {
  onCopy: (e: any) => e.preventDefault(),
  onCut: (e: any) => e.preventDefault(),
  onPaste: (e: any) => e.preventDefault(),
  onContextMenu: (e: any) => e.preventDefault(),
  onDragStart: (e: any) => e.preventDefault(),
  onDrop: (e: any) => e.preventDefault(),
};

const verdictMeta = {
  correct: { label: "Correct", icon: CheckCircle, color: "text-success", bg: "bg-success/15", border: "border-success/40" },
  nearly_correct: { label: "Nearly Correct", icon: AlertTriangle, color: "text-warning", bg: "bg-warning/15", border: "border-warning/40" },
  partially_correct: { label: "Partially Correct", icon: AlertTriangle, color: "text-warning", bg: "bg-warning/10", border: "border-warning/30" },
  incorrect: { label: "Incorrect", icon: XCircle, color: "text-destructive", bg: "bg-destructive/15", border: "border-destructive/40" },
} as const;

export default function CodingChallenge() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [domain, setDomain] = useState("dsa");

  const [stats, setStats] = useState({ solved: 0, attempted: 0, totalScore: 0 });

  // Challenge state
  const [contest, setContest] = useState<Problem[]>([]);
  const [contestIndex, setContestIndex] = useState(0);
  const [contestActive, setContestActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [contestScore, setContestScore] = useState(0);
  const [problemScores, setProblemScores] = useState<Record<string, number>>({});
  const [resumeSkills, setResumeSkills] = useState<string[]>([]);

  // Editor
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("javascript");
  const [evaluating, setEvaluating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [showHints, setShowHints] = useState(false);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (user) fetchUserStats();
  }, [user]);

  useEffect(() => {
    if (!contestActive) return;
    timerRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          endContest("time_up");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [contestActive]);

  const fetchUserStats = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("coding_submissions")
      .select("problem_id, score, status")
      .eq("user_id", user.id);
    const subs = data || [];
    const uniqueProblems = new Set(subs.map((s) => s.problem_id));
    const solved = new Set(subs.filter((s) => s.status === "accepted").map((s) => s.problem_id));
    setStats({
      attempted: uniqueProblems.size,
      solved: solved.size,
      totalScore: subs.reduce((a, b) => a + (b.score || 0), 0),
    });

    const { data: profile } = await supabase
      .from("profiles")
      .select("skills")
      .eq("user_id", user.id)
      .single();
    
    if (profile?.skills) {
      setResumeSkills(profile.skills);
    }
  };

  const startContest = async () => {
    if (!user) {
      toast({ title: "Login required", variant: "destructive" });
      return;
    }
    setGenerating(true);
    try {
      // Always fetch the curated fixed set (3 easy + 4 medium + 3 hard)
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-coding-problems`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ category: domain, resumeSkills }),
        }
      );
      const data = await response.json();
      const generated = Array.isArray(data?.problems) ? data.problems : [];

      // Use the curated payload directly — no DB insert (only admins can write
      // to coding_problems). Synthetic IDs stay stable per (domain, index) so
      // per-problem scoring still works during the contest.
      const problems: Problem[] = generated
        .filter((p: any) => p?.title && p?.description)
        .map((p: any, i: number) => ({
          id: `${domain}-${i}`,
          title: p.title,
          description: p.description,
          category: p.category || domain,
          difficulty: p.difficulty || "medium",
          starter_code: p.starterCode || p.starter_code || {},
          test_cases: p.testCases || p.test_cases || [],
          hidden_test_cases: p.hiddenTestCases || p.hidden_test_cases || [],
          constraints: p.constraints || null,
          hints: p.hints || [],
        }));

      if (problems.length === 0) {
        toast({ title: "No problems available", variant: "destructive" });
        setGenerating(false);
        return;
      }

      setContest(problems);
      setContestIndex(0);
      setContestScore(0);
      setProblemScores({});
      setResults(null);
      const first = problems[0];
      setCode((first.starter_code as any)?.[language] || "// Write your solution here\n");
      const totalT = problems.length * TIME_PER_PROBLEM_MIN * 60;
      setSecondsLeft(totalT);
      setTotalSeconds(totalT);
      setContestActive(true);
      toast({
        title: "🚀 Challenge Started",
        description: `${problems.length} problems · 3 Easy + 4 Medium + 3 Hard · ${problems.length * TIME_PER_PROBLEM_MIN} min`,
      });
    } catch (err: any) {
      toast({ title: "Failed to start", description: err.message, variant: "destructive" });
    }
    setGenerating(false);
  };

  const endContest = async (reason: "time_up" | "finished" | "quit") => {
    setContestActive(false);
    if (timerRef.current) clearInterval(timerRef.current);
    
    let finalScore = 0;
    if (reason !== "quit") {
      finalScore = Object.values(problemScores).reduce((a, b) => a + b, 0);
      const accuracy = contest.length > 0 ? Math.round((Object.values(problemScores).filter(s => s >= 80).length / contest.length) * 100) : 0;
      const timeTakenSec = totalSeconds - secondsLeft;
      const timeTakenMin = Math.round(timeTakenSec / 60);
      
      const topicPerf: Record<string, { attempted: number; totalScore: number }> = {};
      contest.forEach(p => {
        if (!topicPerf[p.category]) topicPerf[p.category] = { attempted: 0, totalScore: 0 };
        topicPerf[p.category].attempted += 1;
        topicPerf[p.category].totalScore += problemScores[p.id] || 0;
      });

      const strong: string[] = [];
      const weak: string[] = [];
      Object.entries(topicPerf).forEach(([cat, data]) => {
        const avg = data.attempted > 0 ? data.totalScore / data.attempted : 0;
        if (avg >= 70) strong.push(cat);
        else if (data.attempted > 0) weak.push(cat);
      });

      const avgScore = contest.length > 0 ? finalScore / contest.length : 0;
      const problemSolvingScore = Math.min(100, Math.round(avgScore * 0.8 + accuracy * 0.2));
      const codeQualityScore = Math.min(100, Math.round(avgScore * 0.9 + 10)); // proxy
      const codingSpeed = timeTakenMin <= contest.length * 5 ? "Fast" : timeTakenMin <= contest.length * 8 ? "Average" : "Slow";

      const overall = Math.round((finalScore / (contest.length * 100)) * 100);

      if (user) {
        await supabase.from("coding_reports").insert({
          user_id: user.id,
          overall_score: overall,
          accuracy,
          time_taken: `${timeTakenMin} mins`,
          question_difficulty: "Mixed",
          topic_wise_performance: topicPerf,
          strong_topics: strong,
          weak_topics: weak,
          coding_speed: codingSpeed,
          problem_solving_score: problemSolvingScore,
          code_quality_score: codeQualityScore,
        });
      }

      if (reason === "time_up") {
        toast({ title: "⏰ Time's up!", description: `Final score: ${finalScore}/${contest.length * 100}` });
      } else {
        toast({ title: "🎉 Challenge complete!", description: `Final score: ${finalScore}/${contest.length * 100}` });
      }
    } else {
      toast({ title: "Challenge exited", description: "Your progress was not saved as a final report." });
    }
    
    fetchUserStats();
  };

  const goToProblem = (i: number) => {
    if (!contest[i]) return;
    setContestIndex(i);
    const p = contest[i];
    setCode((p.starter_code as any)?.[language] || "// Write your solution here\n");
    setResults(null);
    setShowHints(false);
  };

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    const p = contest[contestIndex];
    if (p) setCode((p.starter_code as any)?.[lang] || "// Write your solution here\n");
  };

  const runOrSubmit = async (mode: "run" | "submit") => {
    const p = contest[contestIndex];
    if (!p || !user) return;
    setEvaluating(true);
    setResults(null);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/evaluate-code`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            code,
            language,
            testCases: p.test_cases,
            hiddenTestCases: mode === "submit" ? p.hidden_test_cases : [],
            problemId: p.id,
            userId: user.id,
          }),
        }
      );
      const data = await response.json();
      setResults(data);

      if (mode === "submit") {
        const newScore = Math.max(problemScores[p.id] || 0, data.score || 0);
        const updatedScores = { ...problemScores, [p.id]: newScore };
        setProblemScores(updatedScores);
        setContestScore(Object.values(updatedScores).reduce((a, b) => a + b, 0));
        const v = (data.verdict as keyof typeof verdictMeta) || "incorrect";
        toast({
          title: verdictMeta[v]?.label ?? `Score: ${data.score}/100`,
          description: `Problem ${contestIndex + 1} — ${data.score}/100`,
        });
        fetchUserStats();
      }
    } catch (err: any) {
      toast({ title: "Evaluation failed", description: err.message, variant: "destructive" });
    }
    setEvaluating(false);
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return h > 0
      ? `${h}:${String(mm).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
      : `${mm}:${String(sec).padStart(2, "0")}`;
  };

  const diffColor = (d: string) =>
    d === "easy" ? "text-success" : d === "medium" ? "text-warning" : "text-destructive";
  const diffBg = (d: string) =>
    d === "easy" ? "bg-success/10" : d === "medium" ? "bg-warning/10" : "bg-destructive/10";

  // ============ LOBBY ============
  if (!contestActive) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="glass-card p-5">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-lg bg-success/15 flex items-center justify-center"><CheckCircle className="h-5 w-5 text-success" /></div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Solved</p>
              </div>
              <p className="text-3xl font-display font-bold text-foreground">{stats.solved}</p>
            </div>
            <div className="glass-card p-5">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-lg bg-warning/15 flex items-center justify-center"><ListChecks className="h-5 w-5 text-warning" /></div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Attempted</p>
              </div>
              <p className="text-3xl font-display font-bold text-foreground">{stats.attempted}</p>
            </div>
            <div className="glass-card p-5">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-lg bg-primary/15 flex items-center justify-center"><Trophy className="h-5 w-5 text-primary" /></div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Score</p>
              </div>
              <p className="text-3xl font-display font-bold text-foreground">{stats.totalScore}</p>
            </div>
            <div className="glass-card p-5">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-lg bg-destructive/15 flex items-center justify-center"><Flame className="h-5 w-5 text-destructive" /></div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Eligibility</p>
              </div>
              <p className="text-sm font-medium text-foreground">Counts toward placement score</p>
            </div>
          </div>

          {/* Launcher */}
          <div className="glass-card p-6">
            <div className="flex items-start gap-4 mb-5">
              <div className="h-12 w-12 rounded-xl gradient-bg flex items-center justify-center flex-shrink-0">
                <Code className="h-6 w-6 text-primary-foreground" />
              </div>
              <div className="flex-1">
                <h2 className="text-2xl font-display font-bold text-foreground">Coding Challenge</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Pick a domain and solve <span className="text-primary font-semibold">10 curated problems</span> — <span className="text-success font-medium">3 Easy</span>, <span className="text-warning font-medium">4 Medium</span>, <span className="text-destructive font-medium">3 Hard</span>. Same 10 questions every time per domain.
                </p>
                <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground bg-muted/40 rounded-md px-3 py-2 border border-border w-fit">
                  <ShieldAlert className="h-3.5 w-3.5 text-warning" />
                  Anti-cheat: copy / paste / right-click are disabled during the challenge. You must type every line.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs uppercase tracking-wide text-muted-foreground mb-1.5 block">Domain</label>
                <Select value={domain} onValueChange={setDomain}>
                  <SelectTrigger className="bg-secondary border-border h-11"><SelectValue /></SelectTrigger>
                  <SelectContent className="max-h-[400px]">
                    {domains.map((d) => (
                      <SelectItem key={d.value} value={d.value}>
                        <span className="mr-2">{d.icon}</span>{d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col">
                <label className="text-xs uppercase tracking-wide text-muted-foreground mb-1.5 block">Time Limit</label>
                <div className="h-11 flex items-center gap-2 px-3 rounded-md bg-secondary border border-border">
                  <Timer className="h-4 w-4 text-primary" />
                  <span className="font-mono text-foreground">{10 * TIME_PER_PROBLEM_MIN} minutes total</span>
                </div>
              </div>
            </div>

            <Button
              onClick={startContest}
              disabled={generating}
              size="lg"
              className="w-full mt-5 gradient-bg text-primary-foreground h-12 text-base font-semibold"
            >
              {generating ? (
                <><Loader2 className="h-5 w-5 mr-2 animate-spin" />Loading problems...</>
              ) : (
                <><Flame className="h-5 w-5 mr-2" />Start 10-Problem Challenge<ArrowRight className="h-5 w-5 ml-2" /></>
              )}
            </Button>
          </div>

          {/* Domain grid */}
          <div>
            <h3 className="text-lg font-display font-semibold text-foreground mb-3">All Domains</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {domains.map((d) => (
                <button
                  key={d.value}
                  onClick={() => setDomain(d.value)}
                  className={`glass-card p-4 text-left transition-all hover:border-primary/40 hover:scale-[1.02] ${domain === d.value ? "ring-2 ring-primary/50" : ""}`}
                >
                  <div className="text-2xl mb-2">{d.icon}</div>
                  <p className="text-sm font-medium text-foreground">{d.label}</p>
                  <p className="text-xs text-muted-foreground mt-1">3E · 4M · 3H</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ============ EDITOR ============
  const current = contest[contestIndex];
  if (!current) return <DashboardLayout><div /></DashboardLayout>;

  const timeWarning = secondsLeft < 300;
  const langDef = languages.find((l) => l.value === language)?.prism || Prism.languages.javascript;
  const verdict = (results?.verdict as keyof typeof verdictMeta) || "incorrect";
  const VMeta = verdictMeta[verdict];

  return (
    <DashboardLayout>
      <div className="space-y-3">
        {/* Top bar */}
        <div className="glass-card px-4 py-3 flex items-center gap-4 flex-wrap">
          <Button variant="ghost" size="sm" onClick={() => endContest("quit")} className="text-muted-foreground">
            <ChevronLeft className="h-4 w-4 mr-1" /> Exit
          </Button>
          <div className="h-6 w-px bg-border" />
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-warning" />
            <span className="text-sm font-mono text-foreground">{contestScore}/{contest.length * 100}</span>
          </div>
          <div className="h-6 w-px bg-border" />
          <div className={`flex items-center gap-2 font-mono ${timeWarning ? "text-destructive animate-pulse" : "text-foreground"}`}>
            <Timer className="h-4 w-4" />
            <span className="font-bold">{formatTime(secondsLeft)}</span>
          </div>
          <div className="flex-1" />
          <div className="flex items-center gap-1 flex-wrap">
            {contest.map((p, i) => {
              const score = problemScores[p.id] || 0;
              const isCurrent = i === contestIndex;
              const isSolved = score >= 100;
              const isAttempted = score > 0;
              return (
                <button
                  key={p.id}
                  onClick={() => goToProblem(i)}
                  className={`h-8 w-8 rounded-md text-xs font-bold transition-all ${
                    isCurrent
                      ? "ring-2 ring-primary bg-primary/20 text-primary"
                      : isSolved
                      ? "bg-success/20 text-success hover:bg-success/30"
                      : isAttempted
                      ? "bg-warning/20 text-warning hover:bg-warning/30"
                      : "bg-muted text-muted-foreground hover:bg-muted/70"
                  }`}
                  title={`Problem ${i + 1} (${p.difficulty})`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          {contestIndex < contest.length - 1 ? (
            <Button size="sm" variant="outline" onClick={() => goToProblem(contestIndex + 1)}>
              Next <ArrowRight className="h-3 w-3 ml-1" />
            </Button>
          ) : (
            <Button size="sm" onClick={() => endContest("finished")} className="gradient-bg text-primary-foreground">
              Finish
            </Button>
          )}
        </div>

        <Progress value={(contestScore / (contest.length * 100)) * 100} className="h-1" />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Problem panel — copy/paste blocked */}
          <div
            {...blockEvents}
            style={{ userSelect: "none", WebkitUserSelect: "none" }}
            className="glass-card p-5 space-y-4 overflow-auto max-h-[78vh] select-none"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground font-mono">#{contestIndex + 1}</span>
                <h2 className="text-lg font-display font-bold text-foreground">{current.title}</h2>
              </div>
              <span className={`text-xs px-2 py-1 rounded-full capitalize font-medium ${diffBg(current.difficulty)} ${diffColor(current.difficulty)}`}>
                {current.difficulty}
              </span>
            </div>
            <pre className="whitespace-pre-wrap text-sm text-foreground/90 font-sans leading-relaxed">{current.description}</pre>
            {current.constraints && (
              <div className="border-l-2 border-primary/40 pl-3">
                <h4 className="text-xs uppercase font-semibold text-primary mb-1">Constraints</h4>
                <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono">{current.constraints}</pre>
              </div>
            )}
            {current.hints && current.hints.length > 0 && (
              <div>
                <Button variant="ghost" size="sm" onClick={() => setShowHints(!showHints)} className="text-warning h-auto p-1">
                  <Lightbulb className="h-4 w-4 mr-1" /> {showHints ? "Hide Hints" : `Show ${current.hints.length} Hint${current.hints.length > 1 ? "s" : ""}`}
                </Button>
                {showHints && (
                  <ul className="mt-2 space-y-1">
                    {current.hints.map((h, i) => (
                      <li key={i} className="text-sm text-muted-foreground bg-warning/5 border border-warning/20 rounded p-2">💡 {h}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div>
              <h4 className="text-xs uppercase font-semibold text-foreground mb-2">Sample Test Cases</h4>
              <div className="space-y-2">
                {(current.test_cases as any[]).slice(0, 3).map((tc: any, i: number) => (
                  <div key={i} className="bg-muted/50 rounded-lg p-3 text-xs font-mono">
                    <div className="text-muted-foreground"><span className="text-primary">Input:</span> {String(tc.input)}</div>
                    <div className="text-muted-foreground mt-1"><span className="text-success">Output:</span> {String(tc.expectedOutput)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Editor panel */}
          <div className="space-y-3">
            <div className="glass-card overflow-hidden">
              <div className="flex items-center gap-2 p-2 border-b border-border bg-secondary/40">
                <Select value={language} onValueChange={handleLanguageChange}>
                  <SelectTrigger className="w-[140px] h-8 bg-background border-border text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {languages.map((l) => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-warning/5 border border-warning/20 rounded px-2 py-1">
                  <ShieldAlert className="h-3 w-3 text-warning" />
                  <span>Paste disabled</span>
                </div>
                <div className="flex-1" />
                <Button size="sm" variant="outline" onClick={() => runOrSubmit("run")} disabled={evaluating} className="h-8">
                  {evaluating ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Play className="h-3 w-3 mr-1" />} Run
                </Button>
                <Button size="sm" onClick={() => runOrSubmit("submit")} disabled={evaluating} className="h-8 gradient-bg text-primary-foreground">
                  {evaluating ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Send className="h-3 w-3 mr-1" />} Submit
                </Button>
              </div>
              <div
                {...blockEvents}
                className="bg-[#2d2d2d] max-h-[460px] overflow-auto"
                style={{ fontFamily: '"Fira Code", "Menlo", monospace' }}
              >
                <Editor
                  value={code}
                  onValueChange={(v) => setCode(v)}
                  highlight={(c) => Prism.highlight(c, langDef, language)}
                  padding={14}
                  textareaClassName="outline-none focus:outline-none"
                  style={{
                    fontFamily: '"Fira Code", "Menlo", monospace',
                    fontSize: 13,
                    minHeight: 420,
                    color: "#f8f8f2",
                    caretColor: "#fff",
                  }}
                />
              </div>
            </div>

            {results && (
              <div className={`glass-card p-4 space-y-3 border ${VMeta.border}`}>
                <div className="flex items-center justify-between">
                  <h4 className={`font-semibold flex items-center gap-2 ${VMeta.color}`}>
                    <VMeta.icon className="h-5 w-5" />
                    {VMeta.label}
                  </h4>
                  <span className="text-lg font-bold text-foreground">{results.score}/100</span>
                </div>
                <Progress value={results.score} className="h-1.5" />
                <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                  <span>{results.totalPassed}/{results.totalTests} exact passes</span>
                  {results.nearMatches > 0 && (
                    <span className="text-warning">+ {results.nearMatches} near match{results.nearMatches > 1 ? "es" : ""}</span>
                  )}
                  {results.executionTimeMs > 0 && (
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {results.executionTimeMs}ms</span>
                  )}
                </div>
                {results.feedback && (
                  <div className={`text-xs p-2 rounded ${VMeta.bg} text-foreground/90`}>
                    {results.feedback}
                  </div>
                )}
                <div className="space-y-1 max-h-40 overflow-auto">
                  {results.results?.map((r: any, i: number) => (
                    <div
                      key={i}
                      className={`flex items-center gap-2 text-xs p-2 rounded ${
                        r.passed ? "bg-success/10" : r.nearMatch ? "bg-warning/10" : "bg-destructive/10"
                      }`}
                    >
                      {r.passed ? (
                        <CheckCircle className="h-3 w-3 text-success" />
                      ) : r.nearMatch ? (
                        <AlertTriangle className="h-3 w-3 text-warning" />
                      ) : (
                        <XCircle className="h-3 w-3 text-destructive" />
                      )}
                      <span className="text-foreground">Test {i + 1}</span>
                      <span className={`text-[10px] uppercase ml-1 ${r.passed ? "text-success" : r.nearMatch ? "text-warning" : "text-destructive"}`}>
                        {r.passed ? "exact" : r.nearMatch ? "near" : "fail"}
                      </span>
                      {r.actualOutput && (
                        <span className="text-muted-foreground ml-auto truncate max-w-[200px]">→ {String(r.actualOutput)}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
