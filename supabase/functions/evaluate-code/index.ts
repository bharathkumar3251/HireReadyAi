import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { code, language, testCases, hiddenTestCases, problemId, userId } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const allTests = [...(testCases || []), ...(hiddenTestCases || [])];
    
    const prompt = `You are an expert code evaluator. Analyze the following ${language} code and simulate its execution against each test case.

CODE:
\`\`\`${language}
${code}
\`\`\`

TEST CASES:
${allTests.map((t: any, i: number) => `Test ${i + 1}: Input: ${t.input} | Expected Output: ${t.expectedOutput}`).join('\n')}

For each test case:
- Determine the actualOutput the code would produce.
- Mark "passed" true ONLY if actualOutput exactly matches expectedOutput (ignoring trivial whitespace differences).
- Mark "nearMatch" true if actualOutput is very close to expectedOutput (correct values but different formatting / order / minor numerical rounding) but NOT exact.

Then compute:
- totalPassed = number of exactly-passing tests
- nearMatches = number of near matches (excluding exact passes)
- score = round(100 * (totalPassed + 0.5 * nearMatches) / totalTests)
- verdict = "correct" if all tests pass exactly; "nearly_correct" if score >= 70 but not all exact; "partially_correct" if score >= 30; "incorrect" otherwise

Respond ONLY with valid JSON in this exact format (no markdown):
{
  "results": [
    {"testIndex": 0, "passed": true, "nearMatch": false, "actualOutput": "output", "executionTime": 50}
  ],
  "totalPassed": number,
  "nearMatches": number,
  "totalTests": number,
  "score": number,
  "verdict": "correct" | "nearly_correct" | "partially_correct" | "incorrect",
  "feedback": "brief constructive feedback (max 2 sentences)",
  "executionTimeMs": number
}`;

    let evaluation: any = { results: [] as any[], totalPassed: 0, nearMatches: 0, totalTests: allTests.length, score: 0, verdict: "incorrect", feedback: "Evaluation completed", executionTimeMs: 0 };

    try {
      const apiKey = Deno.env.get("LOVABLE_API_KEY");
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.1,
        }),
      });

      if (!response.ok) {
        console.error("AI gateway error:", response.status);
        throw new Error(`AI gateway returned ${response.status}`);
      }

      const aiData = await response.json();
      let content = aiData.choices?.[0]?.message?.content || "";
      
      const codeBlockMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (codeBlockMatch) content = codeBlockMatch[1];
      
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          evaluation = { ...evaluation, ...JSON.parse(jsonMatch[0]) };
          if (!evaluation.verdict) {
            const s = evaluation.score || 0;
            evaluation.verdict = s >= 100 ? "correct" : s >= 70 ? "nearly_correct" : s >= 30 ? "partially_correct" : "incorrect";
          }
        } catch {}
      }
    } catch (aiError) {
      console.error("AI evaluation failed:", aiError);
      evaluation = {
        results: allTests.map((_, i) => ({ testIndex: i, passed: false, nearMatch: false, actualOutput: "Could not evaluate", executionTime: 0 })),
        totalPassed: 0,
        nearMatches: 0,
        totalTests: allTests.length,
        score: 0,
        verdict: "incorrect",
        feedback: "AI evaluation temporarily unavailable. Please try again.",
        executionTimeMs: 0,
      };
    }

    // Save submission — only when problemId looks like a real UUID (curated
    // problems served from the bank use synthetic IDs like "logic-3" and
    // shouldn't be persisted because they don't exist in coding_problems).
    const isUuid = typeof problemId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(problemId);
    if (userId && isUuid) {
      const { error: insertErr } = await supabase.from("coding_submissions").insert({
        user_id: userId,
        problem_id: problemId,
        language,
        code,
        status: evaluation.score >= 100 ? "accepted" : evaluation.score > 0 ? "partial" : "failed",
        score: evaluation.score,
        test_results: evaluation.results,
        execution_time_ms: evaluation.executionTimeMs || 0,
      });
      if (insertErr) console.error("submission insert failed:", insertErr.message);
    }

    return new Response(JSON.stringify(evaluation), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Function error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
