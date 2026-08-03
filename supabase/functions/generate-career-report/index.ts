import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { GoogleGenerativeAI } from "npm:@google/generative-ai";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userId } = await req.json();

    if (!userId) {
      return new Response(JSON.stringify({ error: "No userId provided" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Fetch all student data
    const [profileRes, interviewsRes, codingRes, aptitudeRes, resumeAnalysisRes] = await Promise.all([
      supabaseClient.from("profiles").select("*").eq("user_id", userId).single(),
      supabaseClient.from("interview_sessions").select("overall_score, status").eq("user_id", userId),
      supabaseClient.from("coding_submissions").select("score, status").eq("user_id", userId),
      supabaseClient.from("aptitude_sessions").select("score, status").eq("user_id", userId).eq("status", "completed"),
      supabaseClient.from("resume_analyses").select("ats_score, missing_keywords, suggestions").eq("user_id", userId).order("created_at", { ascending: false }).limit(1),
    ]);

    const profile = profileRes.data || {};
    const interviews = interviewsRes.data || [];
    const coding = codingRes.data || [];
    const aptitude = aptitudeRes.data || [];
    const resumeAnalysis = resumeAnalysisRes.data?.[0] || {};

    const completedInterviews = interviews.filter(i => i.overall_score);
    const interviewScore = completedInterviews.length
      ? Math.round(completedInterviews.reduce((a, b) => a + (b.overall_score || 0), 0) / completedInterviews.length)
      : 0;

    const codingScore = coding.length ? Math.round(coding.reduce((a, b) => a + (b.score || 0), 0) / coding.length) : 0;
    const aptitudeScore = aptitude.length ? Math.round(aptitude.reduce((a: number, b: any) => a + (b.score || 0), 0) / aptitude.length) : 0;
    const resumeScore = resumeAnalysis.ats_score || 0;

    const overallScore = Math.round((resumeScore * 0.20) + (interviewScore * 0.35) + (codingScore * 0.30) + (aptitudeScore * 0.15));

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY not set");
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash", generationConfig: { responseMimeType: "application/json" } });

    const prompt = `
      You are an elite AI Career Advisor. Analyze the following student performance data and generate a comprehensive career report.
      
      Student Profile:
      Name: ${profile.full_name}
      Bio: ${profile.bio}
      Skills: ${profile.skills?.join(", ") || "None listed"}
      
      Performance Metrics:
      Overall Placement Readiness: ${overallScore}%
      Interview Score: ${interviewScore}%
      Coding Score: ${codingScore}%
      Aptitude Score: ${aptitudeScore}%
      Resume ATS Score: ${resumeScore}%
      
      Produce a JSON response matching exactly this structure with reasonable, highly personalized, and constructive insights based on the scores and skills:
      {
        "career_readiness": "String (e.g. Needs Improvement, Good, Excellent)",
        "domain_suitability": "String (e.g. Frontend Developer, Data Scientist, etc based on skills)",
        "top_skills": ["skill1", "skill2"],
        "weak_skills": ["skill1", "skill2"],
        "technical_analysis": "Detailed text evaluating their coding and technical skills",
        "communication_analysis": "Detailed text evaluating their interview communication",
        "coding_analysis": "Detailed text evaluating coding challenge performance",
        "aptitude_analysis": "Detailed text evaluating logic and quantitative aptitude",
        "interview_analysis": "Detailed text evaluating overall interview readiness",
        "grammar_analysis": "Brief note on communication grammar",
        "confidence_analysis": "Brief note on interview confidence",
        "resume_analysis": "Feedback on resume based on ATS score",
        "ai_suggestions": ["Actionable advice 1", "Actionable advice 2", "Actionable advice 3"],
        "learning_roadmap": [
          {"month": 1, "focus": "Topic to study", "goals": ["Goal 1", "Goal 2"]}
        ],
        "recommended_certifications": ["Cert 1", "Cert 2"],
        "recommended_projects": ["Project Idea 1", "Project Idea 2"],
        "recommended_coding_platforms": ["LeetCode", "HackerRank"],
        "recommended_interview_prep": ["Pramp", "Mock Interviews"],
        "estimated_placement_probability": "Percentage string (e.g. 75%)",
        "company_recommendations": ["Company 1", "Company 2"],
        "salary_prediction": "Estimated salary range string (e.g. $70k - $90k or ₹8LPA - ₹12LPA based on region/skills)",
        "hiring_probability": "High, Medium, or Low",
        "strengths": ["Strength 1", "Strength 2"],
        "weaknesses": ["Weakness 1", "Weakness 2"],
        "next_30_day_plan": [
          {"week": 1, "task": "Specific task"},
          {"week": 2, "task": "Specific task"}
        ],
        "next_60_day_plan": [
          {"month": 2, "milestone": "Specific milestone"}
        ],
        "final_verdict": "A concise concluding paragraph"
      }
      
      Ensure the output is ONLY valid JSON.
    `;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const parsed = JSON.parse(text);

    const { data: reportData, error: reportError } = await supabaseClient
      .from('career_reports')
      .insert({
        user_id: userId,
        overall_score: overallScore,
        career_readiness: parsed.career_readiness,
        domain_suitability: parsed.domain_suitability,
        top_skills: parsed.top_skills,
        weak_skills: parsed.weak_skills,
        technical_analysis: parsed.technical_analysis,
        communication_analysis: parsed.communication_analysis,
        coding_analysis: parsed.coding_analysis,
        aptitude_analysis: parsed.aptitude_analysis,
        interview_analysis: parsed.interview_analysis,
        grammar_analysis: parsed.grammar_analysis,
        confidence_analysis: parsed.confidence_analysis,
        resume_analysis: parsed.resume_analysis,
        ai_suggestions: parsed.ai_suggestions,
        learning_roadmap: parsed.learning_roadmap,
        recommended_certifications: parsed.recommended_certifications,
        recommended_projects: parsed.recommended_projects,
        recommended_coding_platforms: parsed.recommended_coding_platforms,
        recommended_interview_prep: parsed.recommended_interview_prep,
        estimated_placement_probability: parsed.estimated_placement_probability,
        company_recommendations: parsed.company_recommendations,
        salary_prediction: parsed.salary_prediction,
        hiring_probability: parsed.hiring_probability,
        strengths: parsed.strengths,
        weaknesses: parsed.weaknesses,
        next_30_day_plan: parsed.next_30_day_plan,
        next_60_day_plan: parsed.next_60_day_plan,
        final_verdict: parsed.final_verdict,
      })
      .select()
      .single();

    if (reportError) {
      console.error("Error inserting career report:", reportError);
      throw new Error("Failed to insert career report");
    }

    return new Response(JSON.stringify({ report: reportData }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("generate-career-report error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
