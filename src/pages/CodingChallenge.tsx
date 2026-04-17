import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Code, Play, Send, CheckCircle, XCircle, Clock, Trophy, ChevronLeft, Lightbulb, Loader2, Flame, Timer, ArrowRight, ListChecks } from "lucide-react";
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

const difficulties = [
  { value: "easy", label: "Easy", color: "text-success", min: 30 },
  { value: "medium", label: "Medium", color: "text-warning", min: 45 },
  { value: "hard", label: "Hard (Interview)", color: "text-destructive", min: 60 },
  { value: "company", label: "Company Level", color: "text-primary", min: 90 },
];

const languages = [
  { value: "javascript", label: "JavaScript" },
  { value: "python", label: "Python" },
  { value: "cpp", label: "C++" },
  { value: "java", label: "Java" },
  { value: "c", label: "C" },
];

const TIME_PER_PROBLEM_MIN = 9; // tough problems → ~9 minutes each, 10 problems = 90 min set

export default function CodingChallenge() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [domain, setDomain] = useState("dsa");
  const [difficulty, setDifficulty] = useState("hard");

  const [stats, setStats] = useState({ solved: 0, attempted: 0, totalScore: 0 });
  const [submissions, setSubmissions] = useState<any[]>([]);

  // Challenge mode state
  const [contest, setContest] = useState<Problem[]>([]);
  const [contestIndex, setContestIndex] = useState(0);
  const [contestActive, setContestActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [contestScore, setContestScore] = useState(0);
  const [problemScores, setProblemScores] = useState<Record<string, number>>({});

  // Editor state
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

  // Timer for contest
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
    setSubmissions(subs);
  };

  const startContest = async () => {
    if (!user) {
      toast({ title: "Login required", variant: "destructive" });
      return;
    }
    setGenerating(true);
    try {
      // Try DB first for cached problems
      const { data: existing } = await supabase
        .from("coding_problems")
        .select("*")
        .eq("category", domain)
        .eq("difficulty", difficulty)
        .order("created_at", { ascending: false })
        .limit(10);

      let problems: Problem[] = (existing as any[]) || [];

      if (problems.length < 10) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-coding-problems`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
            },
            body: JSON.stringify({ category: domain, difficulty, count: 10 }),
          }
        );
        const data = await response.json();
        const generated = Array.isArray(data?.problems) ? data.problems : [];

        for (const p of generated) {
          if (!p.title || !p.description) continue;
          const { data: inserted } = await supabase
            .from("coding_problems")
            .insert({
              title: p.title,
              description: p.description,
              category: p.category || domain,
              difficulty: p.difficulty || difficulty,
              starter_code: p.starterCode || p.starter_code || {},
              test_cases: p.testCases || p.test_cases || [],
              hidden_test_cases: p.hiddenTestCases || p.hidden_test_cases || [],
              constraints: p.constraints || null,
              hints: p.hints || [],
            })
            .select()
            .single();
          if (inserted) problems.push(inserted as any);
        }
      }

      problems = problems.slice(0, 10);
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
      setSecondsLeft(problems.length * TIME_PER_PROBLEM_MIN * 60);
      setContestActive(true);
      toast({ title: `🚀 Contest Started`, description: `${problems.length} problems · ${problems.length * TIME_PER_PROBLEM_MIN} min` });
    } catch (err: any) {
      toast({ title: "Failed to start", description: err.message, variant: "destructive" });
    }
    setGenerating(false);
  };

  const endContest = async (reason: "time_up" | "finished" | "quit") => {
    setContestActive(false);
    if (timerRef.current) clearInterval(timerRef.current);
    const finalScore = Object.values(problemScores).reduce((a, b) => a + b, 0);
    if (reason === "time_up") {
      toast({ title: "⏰ Time's up!", description: `Final score: ${finalScore}/${contest.length * 100}` });
    } else if (reason === "finished") {
      toast({ title: "🎉 Contest complete!", description: `Final score: ${finalScore}/${contest.length * 100}` });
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
        if (data.score >= 100) {
          toast({ title: "✅ Accepted!", description: `Problem ${contestIndex + 1} solved` });
        } else {
          toast({ title: `Score: ${data.score}/100`, description: data.feedback });
        }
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
    return h > 0 ? `${h}:${String(mm).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${mm}:${String(sec).padStart(2, "0")}`;
  };

  const diffColor = (d: string) =>
    d === "easy" ? "text-success" : d === "medium" ? "text-warning" : d === "hard" ? "text-destructive" : "text-primary";
  const diffBg = (d: string) =>
    d === "easy" ? "bg-success/10" : d === "medium" ? "bg-warning/10" : d === "hard" ? "bg-destructive/10" : "bg-primary/10";

  // ============ CONTEST LOBBY (LeetCode-style) ============
  if (!contestActive) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          {/* Hero stats */}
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
              <p className="text-sm font-medium text-foreground">Counts toward your placement score</p>
            </div>
          </div>

          {/* Challenge launcher */}
          <div className="glass-card p-6">
            <div className="flex items-start gap-4 mb-5">
              <div className="h-12 w-12 rounded-xl gradient-bg flex items-center justify-center flex-shrink-0">
                <Code className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <h2 className="text-2xl font-display font-bold text-foreground">Coding Contest Mode</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Solve <span className="text-primary font-semibold">10 interview-grade problems</span> within a fixed time. LeetCode / CodeChef style. Your score directly contributes to your placement eligibility.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
              <div>
                <label className="text-xs uppercase tracking-wide text-muted-foreground mb-1.5 block">Difficulty</label>
                <Select value={difficulty} onValueChange={setDifficulty}>
                  <SelectTrigger className="bg-secondary border-border h-11"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {difficulties.map((d) => (
                      <SelectItem key={d.value} value={d.value}>
                        <span className={d.color}>● </span>{d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col">
                <label className="text-xs uppercase tracking-wide text-muted-foreground mb-1.5 block">Time Limit</label>
                <div className="h-11 flex items-center gap-2 px-3 rounded-md bg-secondary border border-border">
                  <Timer className="h-4 w-4 text-primary" />
                  <span className="font-mono text-foreground">{10 * TIME_PER_PROBLEM_MIN} minutes</span>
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
                <><Loader2 className="h-5 w-5 mr-2 animate-spin" />Preparing problems...</>
              ) : (
                <><Flame className="h-5 w-5 mr-2" />Start 10-Problem Challenge<ArrowRight className="h-5 w-5 ml-2" /></>
              )}
            </Button>
          </div>

          {/* Domain grid teaser */}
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
                  <p className="text-xs text-muted-foreground mt-1">10 questions · all levels</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ============ CONTEST EDITOR (LeetCode-style split) ============
  const current = contest[contestIndex];
  if (!current) return <DashboardLayout><div /></DashboardLayout>;

  const timeWarning = secondsLeft < 300; // <5min

  return (
    <DashboardLayout>
      <div className="space-y-3">
        {/* Contest top bar */}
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
          {/* Problem nav pills */}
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

        {/* Progress bar */}
        <Progress value={(contestScore / (contest.length * 100)) * 100} className="h-1" />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Problem description */}
          <div className="glass-card p-5 space-y-4 overflow-auto max-h-[78vh]">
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

          {/* Editor */}
          <div className="space-y-3">
            <div className="glass-card overflow-hidden">
              <div className="flex items-center gap-2 p-2 border-b border-border bg-secondary/40">
                <Select value={language} onValueChange={handleLanguageChange}>
                  <SelectTrigger className="w-[140px] h-8 bg-background border-border text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {languages.map((l) => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <div className="flex-1" />
                <Button size="sm" variant="outline" onClick={() => runOrSubmit("run")} disabled={evaluating} className="h-8">
                  {evaluating ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Play className="h-3 w-3 mr-1" />} Run
                </Button>
                <Button size="sm" onClick={() => runOrSubmit("submit")} disabled={evaluating} className="h-8 gradient-bg text-primary-foreground">
                  {evaluating ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Send className="h-3 w-3 mr-1" />} Submit
                </Button>
              </div>
              <Textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="font-mono text-sm bg-background border-0 rounded-none text-foreground min-h-[420px] resize-y focus-visible:ring-0"
                spellCheck={false}
              />
            </div>

            {results && (
              <div className="glass-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground flex items-center gap-2">
                    {results.score >= 100 ? <CheckCircle className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-destructive" />}
                    {results.score >= 100 ? "Accepted" : "Wrong Answer"}
                  </h4>
                  <span className="text-lg font-bold text-foreground">{results.score}/100</span>
                </div>
                <Progress value={results.score} className="h-1.5" />
                <p className="text-xs text-muted-foreground">{results.totalPassed}/{results.totalTests} test cases passed</p>
                {results.feedback && <p className="text-xs text-foreground/80">{results.feedback}</p>}
                {results.executionTimeMs > 0 && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {results.executionTimeMs}ms
                  </p>
                )}
                <div className="space-y-1 max-h-32 overflow-auto">
                  {results.results?.map((r: any, i: number) => (
                    <div key={i} className={`flex items-center gap-2 text-xs p-2 rounded ${r.passed ? "bg-success/10" : "bg-destructive/10"}`}>
                      {r.passed ? <CheckCircle className="h-3 w-3 text-success" /> : <XCircle className="h-3 w-3 text-destructive" />}
                      <span className="text-foreground">Test {i + 1}</span>
                      {r.actualOutput && <span className="text-muted-foreground ml-auto truncate max-w-[200px]">→ {r.actualOutput}</span>}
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
