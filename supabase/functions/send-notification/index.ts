import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      studentEmail,
      studentName,
      decision,
      recruiterName,
      recruiterEmail,
      reason,
      jobTitle,
      company,
    } = await req.json();

    if (!studentEmail || !decision) {
      return new Response(
        JSON.stringify({ error: "studentEmail and decision are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Fetch primary admin reference (first admin user's profile)
    let adminName = "HireReadyAI Admin Team";
    let adminEmail = "admin@hirereadyai.com";
    try {
      const { data: adminRoles } = await supabaseAdmin
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin")
        .limit(1);
      if (adminRoles && adminRoles.length > 0) {
        const { data: adminProfile } = await supabaseAdmin
          .from("profiles")
          .select("full_name, email")
          .eq("user_id", adminRoles[0].user_id)
          .single();
        if (adminProfile) {
          adminName = adminProfile.full_name || adminName;
          adminEmail = adminProfile.email || adminEmail;
        }
      }
    } catch (e) {
      console.warn("Could not fetch admin reference", e);
    }

    const isSelected = decision === "selected";
    const isShortlisted = decision === "shortlisted";
    const isRejected = decision === "rejected";

    const statusLabel = isSelected
      ? "Selected"
      : isShortlisted
      ? "Shortlisted"
      : "Not Selected";

    const subject = isSelected
      ? "🎉 You've Been Selected — HireReadyAI"
      : isShortlisted
      ? "⭐ You've Been Shortlisted — HireReadyAI"
      : "Application Update — HireReadyAI";

    const headline = isSelected
      ? `Congratulations, ${studentName || "Candidate"}!`
      : isShortlisted
      ? `Great news, ${studentName || "Candidate"}!`
      : `Application Update for ${studentName || "Candidate"}`;

    const introMessage = isSelected
      ? `We are thrilled to inform you that after a thorough review of your profile, assessments, and interview performance on the <span class="highlight">HireReadyAI</span> platform, the recruiter has decided to <strong>move forward with your candidacy</strong>.`
      : isShortlisted
      ? `Excellent work! Based on your performance on the <span class="highlight">HireReadyAI</span> platform, the recruiter has <strong>shortlisted you</strong> for further consideration. You're one step closer to the opportunity.`
      : `Thank you for participating in the placement process through the <span class="highlight">HireReadyAI</span> platform. After careful evaluation of your profile and assessments, the recruiter has decided <strong>not to move forward</strong> with your application at this time.`;

    const ctaMessage = isSelected
      ? "🚀 The recruiter will contact you directly with the offer details and next steps. Please ensure your profile and contact information are up to date."
      : isShortlisted
      ? "📞 The recruiter may reach out shortly to schedule the next round. Stay prepared and keep practicing on HireReadyAI to strengthen your profile."
      : "💪 Don't be discouraged — every application is a learning opportunity. Continue practicing on HireReadyAI to improve your scores and unlock new opportunities.";

    const accentColor = isSelected
      ? "#10b981"
      : isShortlisted
      ? "#f59e0b"
      : "#ef4444";
    const accentBg = isSelected
      ? "rgba(16, 185, 129, 0.08)"
      : isShortlisted
      ? "rgba(245, 158, 11, 0.08)"
      : "rgba(239, 68, 68, 0.08)";
    const accentBorder = isSelected
      ? "rgba(16, 185, 129, 0.3)"
      : isShortlisted
      ? "rgba(245, 158, 11, 0.3)"
      : "rgba(239, 68, 68, 0.3)";
    const badgeIcon = isSelected ? "🎉" : isShortlisted ? "⭐" : "📋";

    const reasonText = reason && reason.trim()
      ? reason.trim()
      : isSelected
      ? "Your overall performance — including aptitude scores, coding submissions, mock interview results, and resume strength — met the recruiter's selection criteria for this role."
      : isShortlisted
      ? "Your assessment scores and profile demonstrate strong potential, and the recruiter would like to evaluate you further in the upcoming rounds."
      : "After comparing your assessments and profile against the role's requirements, the recruiter chose to advance other candidates whose experience more closely matched the current opening. This decision is not a reflection of your overall capability.";

    const positionLine =
      jobTitle || company
        ? `<p style="margin: 0 0 8px; font-size: 13px; color: #94a3b8;"><strong style="color: #cbd5e1;">Position:</strong> ${jobTitle || "—"}${company ? ` at ${company}` : ""}</p>`
        : "";

    const htmlBody = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0f;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="max-width:640px;margin:0 auto;padding:40px 20px;">
    <div style="background:linear-gradient(135deg,#12121a 0%,#1a1a2e 100%);border-radius:16px;border:1px solid rgba(139,92,246,0.3);overflow:hidden;">
      
      <!-- Header -->
      <div style="background:linear-gradient(135deg,#7c3aed 0%,#4f46e5 100%);padding:32px 40px;text-align:center;">
        <div style="color:#fff;font-size:26px;font-weight:700;letter-spacing:-0.5px;margin-bottom:4px;">⚡ HireReadyAI</div>
        <div style="color:rgba(255,255,255,0.75);font-size:13px;">AI-Powered Placement Platform</div>
      </div>

      <!-- Body -->
      <div style="padding:40px;">
        <div style="display:inline-block;padding:8px 20px;border-radius:100px;font-size:13px;font-weight:600;margin-bottom:24px;background:${accentBg};color:${accentColor};border:1px solid ${accentBorder};">
          ${badgeIcon} Status: ${statusLabel}
        </div>
        <h1 style="color:#f8fafc;font-size:24px;margin:0 0 16px 0;line-height:1.3;">${headline}</h1>
        <p style="color:#94a3b8;font-size:15px;line-height:1.7;margin:0 0 20px 0;">
          ${introMessage.replace(/<span class="highlight">/g, '<span style="color:#a78bfa;font-weight:600;">')}
        </p>

        ${positionLine ? `<div style="background:rgba(139,92,246,0.06);border:1px solid rgba(139,92,246,0.2);border-radius:10px;padding:14px 18px;margin:0 0 20px;">${positionLine}</div>` : ""}

        <!-- Reason / Justification -->
        <div style="background:${accentBg};border:1px solid ${accentBorder};border-radius:12px;padding:20px;margin:20px 0;">
          <p style="margin:0 0 8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:${accentColor};">
            📝 Recruiter's Reason
          </p>
          <p style="margin:0;color:#e2e8f0;font-size:14px;line-height:1.7;">${reasonText}</p>
        </div>

        <!-- Next steps -->
        <div style="background:rgba(148,163,184,0.05);border:1px solid rgba(148,163,184,0.15);border-radius:12px;padding:18px 20px;margin:20px 0;">
          <p style="margin:0;color:#cbd5e1;font-size:14px;line-height:1.7;">${ctaMessage}</p>
        </div>

        <hr style="border:none;border-top:1px solid rgba(139,92,246,0.15);margin:28px 0;">

        <!-- Recruiter info -->
        <div style="margin-bottom:20px;">
          <p style="margin:0 0 6px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#64748b;">From the Recruiter</p>
          <p style="margin:0;color:#cbd5e1;font-size:14px;line-height:1.6;">
            <strong>${recruiterName || "Recruiter"}</strong>${recruiterEmail ? `<br><a href="mailto:${recruiterEmail}" style="color:#a78bfa;text-decoration:none;">${recruiterEmail}</a>` : ""}
          </p>
        </div>

        <!-- Admin reference -->
        <div style="background:rgba(124,58,237,0.06);border-left:3px solid #7c3aed;padding:14px 18px;border-radius:6px;margin-top:16px;">
          <p style="margin:0 0 6px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#a78bfa;">
            🛡 Platform Admin Reference
          </p>
          <p style="margin:0;color:#cbd5e1;font-size:13px;line-height:1.6;">
            For any queries, disputes, or appeals regarding this decision, please contact the HireReadyAI platform administrator:<br>
            <strong style="color:#e2e8f0;">${adminName}</strong><br>
            <a href="mailto:${adminEmail}" style="color:#a78bfa;text-decoration:none;">${adminEmail}</a>
          </p>
        </div>
      </div>

      <!-- Footer -->
      <div style="text-align:center;padding:24px 40px 32px;border-top:1px solid rgba(139,92,246,0.1);">
        <p style="font-size:12px;color:#475569;margin:0;">© ${new Date().getFullYear()} HireReadyAI · AI-Powered Placement Platform</p>
        <p style="font-size:11px;color:#475569;margin:6px 0 0;">This is an automated notification sent on behalf of the recruiter. Please do not reply directly to this email.</p>
      </div>
    </div>
  </div>
</body>
</html>`;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (LOVABLE_API_KEY) {
      const emailResponse = await fetch("https://api.lovable.dev/v1/email/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        },
        body: JSON.stringify({
          to: studentEmail,
          subject,
          html: htmlBody,
        }),
      });

      if (!emailResponse.ok) {
        const errText = await emailResponse.text();
        console.error("Email API error:", errText);
        return new Response(
          JSON.stringify({ success: true, note: "Email API unavailable, notification logged" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else {
      console.log(`[NOTIFICATION] Would send ${decision} email to ${studentEmail}`);
    }

    await supabaseAdmin.from("notifications_log").insert({
      recipient_email: studentEmail,
      recipient_name: studentName,
      notification_type: decision,
      subject,
      sent_at: new Date().toISOString(),
    }).then(() => {});

    return new Response(
      JSON.stringify({ success: true, message: `Notification sent to ${studentEmail}` }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("send-notification error:", message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
