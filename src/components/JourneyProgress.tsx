import { Link } from "react-router-dom";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { useJourneyProgress } from "@/hooks/useJourneyProgress";
import { Progress } from "@/components/ui/progress";

export default function JourneyProgressStrip() {
  const { steps, completedCount, totalCount, loading } = useJourneyProgress();

  const percent = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="glass-card p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-display font-semibold text-foreground">Your Placement Journey</h3>
          <p className="text-sm text-muted-foreground">
            Complete every step to unlock Jobs & Internships and generate your HireReadyAI Certificate.
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-display font-bold text-primary">{percent}%</p>
          <p className="text-xs text-muted-foreground">{completedCount}/{totalCount} done</p>
        </div>
      </div>

      <Progress value={percent} className="mb-5" />

      <ol className="grid gap-2">
        {steps.map((step, idx) => {
          const prevComplete = idx === 0 || steps[idx - 1].completed;
          const locked = !step.completed && !prevComplete;
          return (
            <li key={step.id}>
              <Link
                to={locked ? "#" : step.path}
                onClick={(e) => locked && e.preventDefault()}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                  step.completed
                    ? "bg-success/5 hover:bg-success/10"
                    : locked
                    ? "opacity-50 cursor-not-allowed"
                    : "hover:bg-muted"
                }`}
              >
                {step.completed ? (
                  <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
                <span className="text-xs text-muted-foreground w-5">{idx + 1}.</span>
                <span className={`text-sm font-medium flex-1 ${step.completed ? "text-foreground" : "text-muted-foreground"}`}>
                  {step.label}
                </span>
                {!locked && !step.completed && (
                  <ArrowRight className="h-3.5 w-3.5 text-primary" />
                )}
                {locked && <span className="text-xs text-muted-foreground">Locked</span>}
              </Link>
            </li>
          );
        })}
      </ol>

      {loading && <p className="text-xs text-muted-foreground mt-3">Refreshing progress…</p>}
    </div>
  );
}
