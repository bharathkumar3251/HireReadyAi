import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Mic, MicOff, Send, Bot, User, Loader2, Play,
  AlertTriangle, ShieldX, ShieldCheck, Eye, Download, ChevronRight, CheckCircle2
} from "lucide-react";

interface Message {
  role: "interviewer" | "candidate";
  content: string;
}

const domains = ["General", "Frontend", "Backend", "Data Science", "Machine Learning", "System Design"];

type InterviewStatus = "idle" | "active" | "warning" | "terminated" | "transition" | "completed";
type Round = "hr" | "technical" | "managerial";

export default function MockInterview() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [domain, setDomain] = useState("General");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  
  // Phase 3 states
  const [resumeContext, setResumeContext] = useState<any>(null);
  const [currentRound, setCurrentRound] = useState<Round>("hr");
  const [completedRounds, setCompletedRounds] = useState(0);
  const [roundScores, setRoundScores] = useState<Record<string, number>>({});
  const [finalEval, setFinalEval] = useState<any>(null);
  const [roundMessagesCount, setRoundMessagesCount] = useState(0);

  const [interviewStatus, setInterviewStatus] = useState<InterviewStatus>("idle");
  const [violationCount, setViolationCount] = useState(0);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [showTerminatedModal, setShowTerminatedModal] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const violationCountRef = useRef(0);
  const sessionIdRef = useRef<string | null>(null);
  const isActiveRef = useRef(false);

  // Keep refs in sync
  useEffect(() => { violationCountRef.current = violationCount; }, [violationCount]);
  useEffect(() => { sessionIdRef.current = sessionId; }, [sessionId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Fetch resume context on mount
  useEffect(() => {
    const fetchContext = async () => {
      if (!user) return;
      try {
        const { data: optData } = await supabase
          .from("resume_optimizations")
          .select("*")
          .eq("user_id", user.id)
          .eq("applied", true)
          .order("created_at", { ascending: false })
          .limit(1);

        if (optData && optData.length > 0) {
          setResumeContext({
            skills: optData[0].optimized_skills,
            projects: optData[0].optimized_projects,
            experience: optData[0].optimized_experience,
            summary: optData[0].optimized_summary,
          });
        } else {
          const { data: resData } = await supabase
            .from("resumes")
            .select("resume_data")
            .eq("user_id", user.id)
            .eq("is_primary", true)
            .limit(1);
          if (resData && resData.length > 0) {
            setResumeContext(resData[0].resume_data);
          }
        }
      } catch (err) {
        console.error("Error fetching context:", err);
      }
    };
    fetchContext();
  }, [user]);

  // ─── Security: visibility & blur detection ───────────────────────────────
  const handleViolation = useCallback(() => {
    if (!isActiveRef.current) return;
    const count = violationCountRef.current + 1;
    violationCountRef.current = count;
    setViolationCount(count);

    if (count === 1) {
      setInterviewStatus("warning");
      setShowWarningModal(true);
    } else {
      setInterviewStatus("terminated");
      setShowWarningModal(false);
      setShowTerminatedModal(true);
      isActiveRef.current = false;
      if (sessionIdRef.current) {
        supabase.from("interview_sessions").update({
          status: "terminated",
          feedback: "Session terminated: candidate switched tabs multiple times.",
          completed_at: new Date().toISOString(),
        }).eq("id", sessionIdRef.current).then();
      }
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      recognitionRef.current?.stop();
    }
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => { if (document.visibilityState === "hidden") handleViolation(); };
    const onBlur = () => handleViolation();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onBlur);
    };
  }, [handleViolation]);

  const startRound = async (roundName: Round) => {
    if (!user) return;
    setIsLoading(true);
    try {
      let currentSessionId = sessionId;
      if (!currentSessionId && roundName === "hr") {
        const { data: session, error } = await supabase
          .from("interview_sessions")
          .insert({ 
            user_id: user.id, 
            domain: domain.toLowerCase(), 
            status: "in_progress",
            round: "hr",
            resume_context: resumeContext || {},
            completed_rounds: 0
          })
          .select()
          .single();
        if (error) throw error;
        currentSessionId = session.id;
        setSessionId(session.id);
        sessionIdRef.current = session.id;
      } else if (currentSessionId) {
        // Update DB round
        await supabase
          .from("interview_sessions")
          .update({ round: roundName, domain: domain.toLowerCase() })
          .eq("id", currentSessionId);
      }

      setInterviewStatus("active");
      isActiveRef.current = true;
      setCurrentRound(roundName);
      setRoundMessagesCount(0);
      setMessages([]); // Clear chat for new round

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-interview`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ 
            action: "ask", 
            domain, 
            messages: [], 
            sessionId: currentSessionId,
            round: roundName,
            resume_context: resumeContext
          }),
        }
      );

      if (!response.ok) throw new Error("AI request failed");
      const data = await response.json();

      const aiMsg: Message = { role: "interviewer", content: data.question };
      setMessages([aiMsg]);

      await supabase
        .from("interview_messages")
        .insert({ session_id: currentSessionId!, role: "interviewer", content: data.question });

      speakText(data.question);
    } catch (err: any) {
      toast({ title: "Error starting round", description: err.message, variant: "destructive" });
    }
    setIsLoading(false);
  };

  const sendAnswer = async () => {
    if (!input.trim() || !sessionId || interviewStatus === "terminated") return;
    const userMsg: Message = { role: "candidate", content: input };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);

    try {
      await supabase
        .from("interview_messages")
        .insert({ session_id: sessionId, role: "candidate", content: input });

      const newRoundCount = roundMessagesCount + 1;
      setRoundMessagesCount(newRoundCount);

      // We do 3 questions per round for Mock Interview (so 3 user replies).
      const shouldEvaluateRound = newRoundCount >= 3;
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-interview`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            action: shouldEvaluateRound ? "evaluate" : "ask",
            domain,
            messages: newMessages,
            sessionId,
            round: currentRound
          }),
        }
      );

      if (!response.ok) throw new Error("AI request failed");
      const data = await response.json();

      if (shouldEvaluateRound) {
        // Round Finished
        isActiveRef.current = false;
        const currentScores = { ...roundScores, [currentRound]: data.score || 70 };
        setRoundScores(currentScores);
        
        const nextCompletedCount = completedRounds + 1;
        setCompletedRounds(nextCompletedCount);
        
        await supabase
          .from("interview_sessions")
          .update({
            round_scores: currentScores,
            completed_rounds: nextCompletedCount
          })
          .eq("id", sessionId);

        if (currentRound === "managerial") {
          // Final round finished, call final_evaluate
          setInterviewStatus("transition"); // show loading
          const { data: allMessages } = await supabase
            .from("interview_messages")
            .select("role, content")
            .eq("session_id", sessionId)
            .order("created_at", { ascending: true });

          const finalRes = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-interview`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
              },
              body: JSON.stringify({
                action: "final_evaluate",
                messages: allMessages || [],
                sessionId
              }),
            }
          );
          
          const finalData = await finalRes.json();
          setFinalEval(finalData);
          setInterviewStatus("completed");
          
          await supabase
            .from("interview_sessions")
            .update({
              status: "completed",
              overall_score: finalData.overall_score || finalData.score || 70,
              feedback: finalData.feedback || "Interview Completed",
              completed_at: new Date().toISOString(),
            })
            .eq("id", sessionId);

          await supabase.from("feedback_reports").insert({
            session_id: sessionId,
            user_id: user!.id,
            overall_rating: finalData.overall_score || finalData.score || 70,
            detailed_feedback: finalData.feedback,
            technical_score: finalData.technical_score,
            communication_score: finalData.communication_score,
            confidence_score: finalData.confidence_score,
            grammar_score: finalData.grammar_score,
            problem_solving_score: finalData.problem_solving_score,
            professionalism_score: finalData.professionalism_score,
            strengths: finalData.strengths || [],
            weaknesses: finalData.weaknesses || [],
            learning_recommendations: finalData.learning_recommendations || [],
            readiness_badge: finalData.readiness_badge
          });
        } else {
          setInterviewStatus("transition");
        }
      } else {
        const aiMsg: Message = { role: "interviewer", content: data.question };
        setMessages((prev) => [...prev, aiMsg]);
        await supabase
          .from("interview_messages")
          .insert({ session_id: sessionId, role: "interviewer", content: data.question });
        speakText(data.question);
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setIsLoading(false);
  };

  const speakText = (text: string) => {
    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      speechSynthesis.speak(utterance);
    }
  };

  const toggleVoiceInput = () => {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      toast({ title: "Speech recognition not supported in this browser", variant: "destructive" });
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) transcript += event.results[i][0].transcript;
      setInput(transcript);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const restartInterview = () => {
    setInterviewStatus("idle");
    setMessages([]);
    setFinalEval(null);
    setSessionId(null);
    sessionIdRef.current = null;
    setViolationCount(0);
    violationCountRef.current = 0;
    isActiveRef.current = false;
    setCurrentRound("hr");
    setCompletedRounds(0);
    setRoundScores({});
    setShowWarningModal(false);
    setShowTerminatedModal(false);
    setInput("");
  };

  const proceedToNextRound = () => {
    if (currentRound === "hr") {
      setInterviewStatus("idle"); // Show domain selection before technical
      setCurrentRound("technical"); 
    } else if (currentRound === "technical") {
      startRound("managerial");
    }
  };

  const renderStepper = () => (
    <div className="flex items-center justify-between mb-8 relative">
      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-muted z-0 rounded-full overflow-hidden">
        <div 
          className="h-full bg-primary transition-all duration-500" 
          style={{ width: `${(completedRounds / 3) * 100}%` }}
        />
      </div>
      
      {['hr', 'technical', 'managerial'].map((step, idx) => {
        const isCompleted = completedRounds > idx;
        const isCurrent = currentRound === step && (interviewStatus === "active" || interviewStatus === "transition");
        
        return (
          <div key={step} className="z-10 flex flex-col items-center gap-2">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors
              ${isCompleted ? 'bg-primary border-primary text-primary-foreground' : 
                isCurrent ? 'bg-background border-primary text-primary shadow-[0_0_15px_rgba(var(--primary),0.5)]' : 
                'bg-background border-muted-foreground text-muted-foreground'}`}
            >
              {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : <span>{idx + 1}</span>}
            </div>
            <span className={`text-xs font-semibold uppercase tracking-wider
              ${isCurrent || isCompleted ? 'text-foreground' : 'text-muted-foreground'}`}
            >
              {step}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <DashboardLayout>
      {showWarningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-card border border-warning/60 rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl animate-in zoom-in-95">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-16 h-16 rounded-full bg-warning/20 flex items-center justify-center">
                <AlertTriangle className="h-8 w-8 text-warning" />
              </div>
              <h3 className="text-xl font-bold text-foreground">Tab Switch Detected!</h3>
              <p className="text-muted-foreground leading-relaxed">
                You switched tabs. Please remain on the interview page.
              </p>
              <Button onClick={() => setShowWarningModal(false)} className="w-full bg-warning text-warning-foreground font-semibold">
                Continue Interview
              </Button>
            </div>
          </div>
        </div>
      )}

      {showTerminatedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="bg-card border border-destructive/60 rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl animate-in zoom-in-95">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center">
                <ShieldX className="h-8 w-8 text-destructive" />
              </div>
              <h3 className="text-xl font-bold text-destructive">Interview Terminated</h3>
              <p className="text-muted-foreground">Terminated due to multiple tab switching.</p>
              <Button onClick={restartInterview} variant="outline" className="w-full border-destructive/40 text-destructive">
                Restart Interview
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto space-y-6">
        
        {interviewStatus !== 'idle' && renderStepper()}

        {interviewStatus === "idle" && (
          <div className="glass-card p-8 text-center">
            <Bot className="h-16 w-16 text-primary mx-auto mb-4" />
            <h2 className="text-2xl font-display font-bold text-foreground mb-2">
              {currentRound === 'hr' ? 'AI Mock Interview' : 'Technical Round Setup'}
            </h2>
            <p className="text-muted-foreground mb-6">
              {currentRound === 'hr' 
                ? "Your 3-round interview starts with an HR round." 
                : "Select your domain for the Technical Round."}
            </p>

            {currentRound === 'technical' && (
              <div className="flex flex-wrap justify-center gap-2 mb-6">
                {domains.map((d) => (
                  <button
                    key={d}
                    onClick={() => setDomain(d)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      domain === d ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-muted"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}

            <Button
              onClick={() => startRound(currentRound)}
              disabled={isLoading}
              className="gradient-bg text-primary-foreground px-8"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
              {currentRound === 'hr' ? 'Start HR Round' : 'Start Technical Round'}
            </Button>
          </div>
        )}

        {interviewStatus === "transition" && (
          <div className="glass-card p-10 text-center animate-in fade-in zoom-in-95">
            <div className="w-20 h-20 bg-success/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 className="w-10 h-10 text-success" />
            </div>
            <h2 className="text-3xl font-display font-bold mb-4">
              Round {completedRounds} Completed!
            </h2>
            <p className="text-lg text-muted-foreground mb-8">
              Great job! Your {currentRound} round score is {roundScores[currentRound] || 70}/100.
            </p>
            <Button onClick={proceedToNextRound} className="gap-2" size="lg">
              Proceed to Next Round <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        )}

        {interviewStatus === "active" && (
          <>
            <div className="flex justify-between items-center px-2">
              <span className="text-sm font-semibold uppercase tracking-wider text-primary">
                {currentRound} Round
              </span>
              <span className="text-sm text-muted-foreground">
                Question {roundMessagesCount + 1} of 3
              </span>
            </div>
            <div className="glass-card p-4 min-h-[400px] max-h-[500px] overflow-y-auto space-y-4">
              {messages.map((msg, i) => (
                <div key={i} className={`flex gap-3 ${msg.role === "candidate" ? "flex-row-reverse" : ""}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      msg.role === "interviewer" ? "bg-primary/10" : "bg-info/10"
                    }`}
                  >
                    {msg.role === "interviewer" ? <Bot className="h-4 w-4 text-primary" /> : <User className="h-4 w-4 text-info" />}
                  </div>
                  <div className={`max-w-[80%] p-3 rounded-xl text-sm ${
                      msg.role === "interviewer" ? "bg-secondary text-foreground" : "bg-primary/10 text-foreground"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                  <div className="bg-secondary p-3 rounded-xl">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="glass-card p-4 flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleVoiceInput}
                className={isListening ? "text-destructive animate-pulse" : "text-muted-foreground"}
              >
                {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendAnswer()}
                placeholder="Type or speak your answer..."
                className="flex-1 bg-transparent text-foreground placeholder:text-muted-foreground outline-none"
              />
              <Button
                onClick={sendAnswer}
                disabled={!input.trim() || isLoading}
                size="icon"
                className="gradient-bg text-primary-foreground"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </>
        )}

        {interviewStatus === "completed" && finalEval && (
          <div className="glass-card p-8 animate-in slide-in-from-bottom-4">
            <div className="text-center mb-8">
              <div className="inline-block px-4 py-1.5 rounded-full bg-primary/10 text-primary font-semibold text-sm mb-4">
                {finalEval.readiness_badge || "Placement Ready"}
              </div>
              <h2 className="text-3xl font-display font-bold text-foreground mb-2">Final Evaluation Report</h2>
              <p className="text-5xl font-black text-transparent bg-clip-text gradient-bg mt-4">
                {finalEval.overall_score || finalEval.score || 70}%
              </p>
              <p className="text-muted-foreground mt-2">Overall Interview Score</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
              {[
                { label: "Technical", score: finalEval.technical_score },
                { label: "Communication", score: finalEval.communication_score },
                { label: "Confidence", score: finalEval.confidence_score },
                { label: "Grammar", score: finalEval.grammar_score },
                { label: "Problem Solving", score: finalEval.problem_solving_score },
                { label: "Professionalism", score: finalEval.professionalism_score },
              ].map((metric) => (
                <div key={metric.label} className="bg-secondary/50 rounded-xl p-4 text-center">
                  <p className="text-sm text-muted-foreground mb-1">{metric.label}</p>
                  <p className="text-2xl font-bold text-foreground">{metric.score || '--'}%</p>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-6 mb-8">
              <div className="bg-success/5 rounded-xl p-5 border border-success/20">
                <h4 className="font-semibold text-success mb-3">Key Strengths</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {finalEval.strengths?.map((s: string, i: number) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-success mt-0.5">•</span> {s}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="bg-destructive/5 rounded-xl p-5 border border-destructive/20">
                <h4 className="font-semibold text-destructive mb-3">Areas to Improve</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {finalEval.weaknesses?.map((w: string, i: number) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-destructive mt-0.5">•</span> {w}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex justify-center gap-4">
              <Button onClick={() => window.print()} variant="outline" className="gap-2">
                <Download className="w-4 h-4" /> Download PDF
              </Button>
              <Button onClick={restartInterview}>
                Start New Interview
              </Button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
