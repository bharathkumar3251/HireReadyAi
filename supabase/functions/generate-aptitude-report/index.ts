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
    const { sessionId } = await req.json();

    if (!sessionId) {
      return new Response(JSON.stringify({ error: "No sessionId provided" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: sessionData, error: sessionError } = await supabaseClient
      .from('aptitude_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (sessionError || !sessionData) {
      return new Response(JSON.stringify({ error: "Session not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY not set");
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash", generationConfig: { responseMimeType: "application/json" } });

    const prompt = `
      You are an AI placement expert evaluating a student's aptitude test performance.
      Analyze the following aptitude session data and generate a comprehensive aptitude report.
      
      Session Data:
      Total Questions: ${sessionData.total_questions}
      Correct Answers: ${sessionData.correct_answers}
      Score: ${sessionData.score}
      Time Taken (seconds): ${sessionData.time_taken_seconds}
      Category: ${sessionData.category}
      
      Produce a JSON response with the following fields:
      - breakdown: An object mapping categories (e.g., "Logical", "Quantitative", "Verbal") to a score out of 100. Make a reasonable breakdown based on the overall score.
      - strong_areas: Array of strings.
      - weak_areas: Array of strings.
      - ai_suggestions: Array of 3-5 actionable sentences to improve aptitude skills.
      - cognitive_score: A number out of 100 representing cognitive ability.
      
      Return ONLY valid JSON.
    `;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const parsed = JSON.parse(text);

    const { data: reportData, error: reportError } = await supabaseClient
      .from('aptitude_reports')
      .insert({
        user_id: sessionData.user_id,
        session_id: sessionId,
        overall_score: sessionData.score,
        breakdown: parsed.breakdown,
        strong_areas: parsed.strong_areas,
        weak_areas: parsed.weak_areas,
        ai_suggestions: parsed.ai_suggestions,
        cognitive_score: parsed.cognitive_score,
      })
      .select()
      .single();

    if (reportError) {
      console.error("Error inserting report:", reportError);
      throw new Error("Failed to insert report");
    }

    return new Response(JSON.stringify({ report: reportData }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("generate-aptitude-report error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
