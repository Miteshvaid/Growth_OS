let nodemailer;
try {
  nodemailer = require("nodemailer");
} catch {
  nodemailer = null;
}

const dns = require("dns");
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder("ipv4first");
}

const { env } = require("./config/env");
const { escapeHtml } = require("./utils/sanitize");

const createTransporter = (overridePort, overrideSecure) => {
  if (nodemailer && env.SMTP_USER && env.SMTP_PASS) {
    const host = env.SMTP_HOST || "smtp.gmail.com";
    const isGmail = host.includes("gmail");
    const port = overridePort || Number(env.SMTP_PORT) || (isGmail ? 465 : 587);
    const secure = overrideSecure !== undefined ? overrideSecure : port === 465;

    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
      family: 4,
    });
  }

  return {
    sendMail: async (options) => {
      console.log(`[EMAIL SERVICE] Simulated delivery to: ${options.to} | Subject: ${options.subject}`);
      return { messageId: "simulated-" + Date.now(), simulated: true };
    },
  };
};

const sendViaResend = async ({ to, subject, html, attachments = [] }) => {
  const payload = {
    from: env.RESEND_FROM || "GrowthOS <onboarding@resend.dev>",
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
  };
  if (attachments.length > 0) {
    payload.attachments = attachments.map((att) => ({
      filename: att.filename,
      content: Buffer.isBuffer(att.content) ? att.content.toString("base64") : att.content,
    }));
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error?.message || "Resend API dispatch failed");
  }
  return { messageId: data.id };
};

async function dispatchEmail({ to, subject, html, attachments = [] }) {
  const mailOptions = {
    from: env.SMTP_FROM || env.SMTP_USER || '"GrowthOS" <noreply@growthos.app>',
    to,
    subject,
    html,
    attachments,
  };

  if (env.RESEND_API_KEY) {
    try {
      return await sendViaResend({ to, subject, html, attachments });
    } catch (err) {
      console.error("[EMAIL SERVICE] Resend API error:", err.message);
    }
  }

  try {
    const transporter = createTransporter(465, true);
    return await transporter.sendMail(mailOptions);
  } catch (primaryErr) {
    if (env.SMTP_USER && env.SMTP_PASS) {
      console.warn("[EMAIL SERVICE] Port 465 failed, retrying 587:", primaryErr.message);
      const fallback = createTransporter(587, false);
      return await fallback.sendMail(mailOptions);
    }
    throw primaryErr;
  }
}

function wrapEmailLayout(title, bodyHtml, footerNote = "You are receiving this email from your GrowthOS account.") {
  return `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#0D1117; color:#F0F6FC; padding:32px 20px; margin:0;">
      <div style="max-width:580px; margin:0 auto; background:#161B22; border:1px solid #30363D; border-radius:12px; padding:28px;">
        <div style="margin-bottom:20px;">
          <span style="font-size:20px; font-weight:700; color:#F0F6FC;">Growth<span style="color:#34D399;">OS</span></span>
          <div style="font-size:12px; color:#94A3B8; margin-top:2px;">Learn. Focus. Grow.</div>
        </div>
        <h1 style="font-size:18px; color:#F0F6FC; margin:0 0 12px 0;">${escapeHtml(title)}</h1>
        ${bodyHtml}
        <div style="margin-top:24px; padding-top:16px; border-top:1px solid #30363D; font-size:12px; color:#94A3B8;">
          ${escapeHtml(footerNote)}
        </div>
      </div>
    </div>
  `;
}

async function sendProductivityReport({ to, userName, summary, period = "Weekly", unsubscribeUrl = "" }) {
  const safeName = escapeHtml(userName || "Student");
  const safePeriod = escapeHtml(period);
  const bodyHtml = `
    <p style="font-size:14px; color:#CBD5E1; line-height:1.6;">Hi ${safeName}, here is your real ${safePeriod.toLowerCase()} study summary from GrowthOS:</p>
    <table style="width:100%; border-collapse:separate; border-spacing:8px; margin:16px 0;">
      <tr>
        <td style="background:#0D1117; border:1px solid #30363D; border-radius:8px; padding:14px; text-align:center;">
          <div style="font-size:22px; font-weight:700; color:#34D399;">${Number(summary.totalFocusMinutes || 0)}m</div>
          <div style="font-size:12px; color:#94A3B8;">Focused Study</div>
        </td>
        <td style="background:#0D1117; border:1px solid #30363D; border-radius:8px; padding:14px; text-align:center;">
          <div style="font-size:22px; font-weight:700; color:#818CF8;">${Number(summary.completedTasks || 0)} / ${Number(summary.totalTasks || 0)}</div>
          <div style="font-size:12px; color:#94A3B8;">Tasks Done</div>
        </td>
      </tr>
      <tr>
        <td style="background:#0D1117; border:1px solid #30363D; border-radius:8px; padding:14px; text-align:center;">
          <div style="font-size:22px; font-weight:700; color:#FBBF24;">${Number(summary.totalSessions || summary.totalCheckins || 0)}</div>
          <div style="font-size:12px; color:#94A3B8;">Focus Sessions</div>
        </td>
        <td style="background:#0D1117; border:1px solid #30363D; border-radius:8px; padding:14px; text-align:center;">
          <div style="font-size:22px; font-weight:700; color:#34D399;">${Number(summary.currentStreak || 0)} days</div>
          <div style="font-size:12px; color:#94A3B8;">Study Streak</div>
        </td>
      </tr>
    </table>
    ${unsubscribeUrl ? `<p style="font-size:12px; color:#94A3B8;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#818CF8;">Unsubscribe from study reports</a></p>` : ""}
  `;

  const attachments = [];
  try {
    const { jsPDF } = require("jspdf");
    const doc = new jsPDF();
    doc.setFillColor(13, 17, 23);
    doc.rect(0, 0, 210, 38, "F");
    doc.setTextColor(240, 246, 252);
    doc.setFontSize(22);
    doc.text("GrowthOS", 14, 21);
    doc.setTextColor(52, 211, 153);
    doc.setFontSize(11);
    doc.text(`${period} Learning & Focus Report`, 14, 30);

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(13);
    doc.text(`Student: ${String(userName || "Student").slice(0, 80)}`, 14, 52);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`, 14, 59);
    doc.text(`Focused Study Time: ${Number(summary.totalFocusMinutes || 0)} min`, 14, 74);
    doc.text(`Focus Sessions: ${Number(summary.totalSessions || summary.totalCheckins || 0)}`, 14, 82);
    doc.text(`Tasks Completed: ${Number(summary.completedTasks || 0)} / ${Number(summary.totalTasks || 0)}`, 14, 90);
    doc.text(`Average Focus Rating: ${Number(summary.avgFocus || 0)} / 5`, 14, 98);
    doc.text(`Study Streak: ${Number(summary.currentStreak || 0)} days`, 14, 106);

    attachments.push({
      filename: `GrowthOS_${String(period).replace(/\s+/g, "_")}_Report.pdf`,
      content: Buffer.from(doc.output("arraybuffer")),
      contentType: "application/pdf",
    });
  } catch (err) {
    console.warn("[EMAIL SERVICE] PDF attachment skipped:", err.message);
  }

  return dispatchEmail({
    to,
    subject: `Your GrowthOS ${period} Study Report`,
    html: wrapEmailLayout(`${period} Study Report`, bodyHtml, "Manage email preferences inside GrowthOS Settings."),
    attachments,
  });
}

async function sendVerificationEmail({ to, userName, verifyUrl }) {
  const bodyHtml = `
    <p style="font-size:14px; color:#CBD5E1; line-height:1.6;">Hi ${escapeHtml(userName || "there")}, please verify your email address for GrowthOS by clicking the button below.</p>
    <p style="margin:20px 0;"><a href="${escapeHtml(verifyUrl)}" style="display:inline-block; background:#818CF8; color:#0D1117; font-weight:600; text-decoration:none; padding:10px 18px; border-radius:8px; font-size:14px;">Verify Email Address</a></p>
    <p style="font-size:12px; color:#94A3B8;">This link expires in 24 hours. If you did not request this, you can safely ignore this email.</p>
  `;
  return dispatchEmail({
    to,
    subject: "Verify your GrowthOS email address",
    html: wrapEmailLayout("Verify your email", bodyHtml),
  });
}

async function sendPasswordResetEmail({ to, userName, resetUrl }) {
  const bodyHtml = `
    <p style="font-size:14px; color:#CBD5E1; line-height:1.6;">Hi ${escapeHtml(userName || "there")}, we received a request to reset your GrowthOS password.</p>
    <p style="margin:20px 0;"><a href="${escapeHtml(resetUrl)}" style="display:inline-block; background:#818CF8; color:#0D1117; font-weight:600; text-decoration:none; padding:10px 18px; border-radius:8px; font-size:14px;">Reset Password</a></p>
    <p style="font-size:12px; color:#94A3B8;">This link expires in 1 hour and can only be used once. If you didn't request a reset, ignore this email.</p>
  `;
  return dispatchEmail({
    to,
    subject: "Reset your GrowthOS password",
    html: wrapEmailLayout("Password Reset", bodyHtml),
  });
}

module.exports = {
  sendProductivityReport,
  sendVerificationEmail,
  sendPasswordResetEmail,
  dispatchEmail,
};
