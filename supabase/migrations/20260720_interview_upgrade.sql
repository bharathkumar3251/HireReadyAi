-- Add multi-round columns to interview_sessions
ALTER TABLE public.interview_sessions 
ADD COLUMN round text DEFAULT 'hr',
ADD COLUMN resume_context jsonb DEFAULT '{}'::jsonb,
ADD COLUMN round_scores jsonb DEFAULT '{}'::jsonb,
ADD COLUMN completed_rounds int4 DEFAULT 0;

-- Add detailed scores and readiness to feedback_reports
ALTER TABLE public.feedback_reports
ADD COLUMN technical_score int4,
ADD COLUMN communication_score int4,
ADD COLUMN confidence_score int4,
ADD COLUMN grammar_score int4,
ADD COLUMN problem_solving_score int4,
ADD COLUMN professionalism_score int4,
ADD COLUMN readiness_badge text,
ADD COLUMN learning_recommendations text[];
