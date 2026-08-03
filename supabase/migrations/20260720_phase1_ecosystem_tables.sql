-- Create coding_reports table
CREATE TABLE public.coding_reports (
    id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    overall_score int4,
    accuracy int4,
    time_taken text,
    question_difficulty text,
    topic_wise_performance jsonb,
    strong_topics text[],
    weak_topics text[],
    coding_speed text,
    problem_solving_score int4,
    code_quality_score int4,
    created_at timestamptz DEFAULT now(),
    PRIMARY KEY (id)
);

-- Create aptitude_reports table
CREATE TABLE public.aptitude_reports (
    id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    quantitative_score int4,
    logical_score int4,
    verbal_score int4,
    analytical_score int4,
    time_management text,
    accuracy int4,
    wrong_attempts int4,
    correct_attempts int4,
    average_time text,
    ai_suggestions text[],
    weak_chapters text[],
    strong_chapters text[],
    learning_resources jsonb,
    created_at timestamptz DEFAULT now(),
    PRIMARY KEY (id)
);

-- Create hireready_certificates table
CREATE TABLE public.hireready_certificates (
    id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    overall_score int4,
    readiness_badge text,
    certificate_number text,
    issue_date timestamptz DEFAULT now(),
    verification_id text,
    eligible_companies text[],
    resume_score int4,
    interview_score int4,
    coding_score int4,
    aptitude_score int4,
    created_at timestamptz DEFAULT now(),
    PRIMARY KEY (id)
);

-- Create career_reports table
CREATE TABLE public.career_reports (
    id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    overall_score int4,
    career_readiness text,
    domain_suitability text,
    top_skills text[],
    weak_skills text[],
    technical_analysis text,
    communication_analysis text,
    coding_analysis text,
    aptitude_analysis text,
    interview_analysis text,
    grammar_analysis text,
    confidence_analysis text,
    resume_analysis text,
    ai_suggestions text[],
    learning_roadmap jsonb,
    recommended_certifications text[],
    recommended_projects text[],
    recommended_coding_platforms text[],
    recommended_interview_prep text[],
    estimated_placement_probability text,
    company_recommendations text[],
    salary_prediction text,
    hiring_probability text,
    strengths text[],
    weaknesses text[],
    next_30_day_plan jsonb,
    next_60_day_plan jsonb,
    final_verdict text,
    created_at timestamptz DEFAULT now(),
    PRIMARY KEY (id)
);

-- Row Level Security
ALTER TABLE public.coding_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aptitude_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hireready_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own coding reports" ON public.coding_reports FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own coding reports" ON public.coding_reports FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own aptitude reports" ON public.aptitude_reports FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own aptitude reports" ON public.aptitude_reports FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own certificates" ON public.hireready_certificates FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own certificates" ON public.hireready_certificates FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own career reports" ON public.career_reports FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own career reports" ON public.career_reports FOR INSERT WITH CHECK (auth.uid() = user_id);
