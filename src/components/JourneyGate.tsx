import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Lock, ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { useJourneyProgress } from "@/hooks/useJourneyProgress";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
  /** Show a "recommended" softer gate instead of blocking. */
  soft?: boolean;
  title?: string;
  description?: string;
}

/**
 * Blocks (or warns on) access to Jobs / Internships until every mandatory
 * step of the placement journey is completed. Uses real DB progress — no mock data.
 */
export default function JourneyGate({ children, soft = false, title, description }: Props) {
  const { steps, allMandatoryComplete, loading } = useJourneyProgress();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (allMandatoryComplete) return <>{children}</>;

  const remaining = steps.filter((s) => s.id !== "certificate" && !s.completed);

  return (
    <div className="max-w-2xl mx-auto glass-card p-8 text-center">
      <div className="inline-flex p-3 rounded-2xl bg-warning/10 mb-4">
        <Lock className="h-6 w-6 text-warning" />
      </div>
      <h2 className="text-2xl font-display font-bold text-foreground mb-2">
        {title || "Complete Your Placement Journey First"}
      </h2>
      <p className="text-muted-foreground mb-6">
        {description ||
          "Jobs and Internships open only after you finish every mandatory step. Your scores from the earlier modules power the eligibility check."}
      </p>

      <ol className="text-left space-y-2 mb-6">
        {steps
          .filter((s) => s.id !== "certificate")
          .map((step, idx) => (
            <li
              key={step.id}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg ${
                step.completed ? "bg-success/5" : "bg-muted/40"
              }`}
            >
              {step.completed ? (
                <CheckCircle2 className="h-4 w-4 text-success" />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground" />
              )}
              <span className="text-xs text-muted-foreground w-5">{idx + 1}.</span>
              <span className={`text-sm flex-1 ${step.completed ? "text-foreground" : "text-muted-foreground"}`}>
                {step.label}
              </span>
              {step.completed && <span className="text-xs text-success">Done</span>}
            </li>
          ))}
      </ol>

      {remaining[0] && (
        <Link to={remaining[0].path}>
          <Button className="gradient-bg">
            Continue with {remaining[0].label} <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </Link>
      )}

      {soft && (
        <p className="text-xs text-muted-foreground mt-4">
          (Soft gate — you can browse but cannot apply until the journey is complete.)
        </p>
      )}
    </div>
  );
}
