import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MODEL = "google/gemini-2.5-flash";

function safeJson(txt: string): any | null {
  const fence = txt.match(/```(?:json)?\s*([\s\S]*?)```/);
  const src = fence ? fence[1] : txt;
  const m = src.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

async function callAI(system: string, user: string): Promise<any> {
  const key = Deno.env.get("LOVABLE_API_KEY");
  if (!key) throw new Error("Missing LOVABLE_API_KEY");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (res.status === 429) throw new Error("RATE_LIMIT");
  if (res.status === 402) throw new Error("CREDITS");
  if (!res.ok) throw new Error(`AI error ${res.status}`);
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || "";
  const parsed = safeJson(content);
  if (!parsed) throw new Error("AI did not return valid JSON");
  return parsed;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { action, resumeData, targetRole, analysis } = await req.json();
    const domain = resumeData?.domain || targetRole || "Software Engineering";

    if (action === "analyze") {
      const system = `You are a strict ATS (Applicant Tracking System) evaluator and senior technical recruiter for the ${domain} domain. Return ONLY valid JSON, no prose.`;
      const user = `Analyse this resume for ATS compatibility, formatting, keyword coverage and content quality.

Resume JSON:
${JSON.stringify(resumeData)}

Target domain: ${domain}

Return JSON with exactly this shape:
{
  "ats_score": <0-100 overall ATS score>,
  "formatting_score": <0-100 layout/structure/parseability>,
  "keyword_score": <0-100 domain keyword coverage>,
  "content_score": <0-100 quality of summary/projects/experience>,
  "strengths": ["...", "..."],
  "weaknesses": ["...", "..."],
  "missing_keywords": ["skill1","skill2"],
  "suggestions": ["actionable improvement 1", "..."],
  "gap_analysis": {
    "missing_sections": ["..."],
    "weak_sections": ["..."],
    "industry_benchmark": "1-2 line comparison vs typical ${domain} candidate"
  }
}`;
      const out = await callAI(system, user);
      return new Response(JSON.stringify(out), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "optimize") {
      const system = `You rewrite resume sections to maximise ATS score for the ${domain} domain while staying truthful to the candidate's real background. Return ONLY valid JSON.`;
      const user = `Rewrite the resume sections below to be ATS-friendly, keyword-rich for ${domain}, quantified where possible, and concise.

Current resume:
${JSON.stringify(resumeData)}

Prior analysis (if any):
${JSON.stringify(analysis ?? {})}

Return JSON with exactly this shape:
{
  "before_score": <0-100 estimated current ATS score>,
  "after_score": <0-100 estimated ATS score after applying these rewrites>,
  "optimized_summary": "rewritten 2-3 sentence professional summary",
  "optimized_skills": "comma-separated ATS-friendly skill list for ${domain}",
  "optimized_projects": "rewritten projects section, bullet-style plain text",
  "optimized_experience": "rewritten experience section, bullet-style plain text",
  "added_keywords": ["kw1","kw2"],
  "change_notes": ["what was changed and why", "..."]
}`;
      const out = await callAI(system, user);
      return new Response(JSON.stringify(out), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    const status = msg === "RATE_LIMIT" ? 429 : msg === "CREDITS" ? 402 : 500;
    return new Response(JSON.stringify({ error: msg }), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
