
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.BREVO_SMTP_HOST,
  port: Number(process.env.BREVO_SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.BREVO_SMTP_USER,
    pass: process.env.BREVO_SMTP_KEY,
  },
});

const validateEmailConfig = () => {
  const missing = [
    ["BREVO_SMTP_HOST", process.env.BREVO_SMTP_HOST],
    ["BREVO_SMTP_USER", process.env.BREVO_SMTP_USER],
    ["BREVO_SMTP_KEY", process.env.BREVO_SMTP_KEY],
    ["EMAIL_FROM", process.env.EMAIL_FROM],
  ].filter(([, value]) => !value).map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(`Missing email configuration: ${missing.join(", ")}`);
  }
};

const verifyEmailService = async () => {
  validateEmailConfig();
  await transporter.verify();
  return { success: true };
};

const sendEmail = async ({ to, subject, html }) => {
  try {
    validateEmailConfig();

    if (!to) {
      throw new Error("Email recipient is required");
    }

    const info = await transporter.sendMail({
      from: {
        name: process.env.EMAIL_FROM_NAME || "FixNear",
        address: process.env.EMAIL_FROM,
      },
      to,
      subject,
      html,
    });

    console.log("Email sent:", info.messageId);
    return { success: true };
  } catch (error) {
    console.error("Email sending failed:", error.message);
    return { success: false, error: error.message };
  }
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const buildComplaintRegisteredEmail = ({ name, complaintId, category, address, date, status }) => ({
  subject: "Your Complaint Has Been Registered - FixNear",
  html: `
    <div style="font-family: Arial, sans-serif; color: #202124; line-height: 1.6;">
      <h2>Dear ${escapeHtml(name)},</h2>
      <p>Thank you for reporting a civic issue through FixNear.</p>
      <p>Your complaint has been successfully registered. The details are provided below.</p>

      <h3>Complaint Details</h3>
      <p><strong>Complaint ID:</strong> ${escapeHtml(complaintId)}</p>
      <p><strong>Issue Type:</strong> ${escapeHtml(category)}</p>
      <p><strong>Location:</strong> ${escapeHtml(address)}</p>
      <p><strong>Date:</strong> ${escapeHtml(date)}</p>
      <p><strong>Status:</strong> ${escapeHtml(status)}</p>

      <h3>What happens next?</h3>
      <ol>
        <li>Your complaint will be reviewed by the concerned authority.</li>
        <li>Your complaint will be forwarded to the relevant department.</li>
        <li>You will receive notifications when its status changes.</li>
        <li>You can track the complaint through your FixNear dashboard.</li>
      </ol>

      <p>Thank you for helping us identify civic issues and improve our communities.</p>
      <p>Regards,<br><strong>FixNear Support Team</strong></p>
      <p><small>This is an automated notification. Please do not reply to this email.</small></p>
    </div>
  `,
});

const sendComplaintRegisteredEmail = async ({ to, name, complaintId, category, address, date, status }) => {
  const template = buildComplaintRegisteredEmail({
    name,
    complaintId,
    category,
    address,
    date,
    status,
  });

  return sendEmail({
    to,
    subject: template.subject,
    html: template.html,
  });
};

module.exports = {
  sendEmail,
  verifyEmailService,
  buildComplaintRegisteredEmail,
  sendComplaintRegisteredEmail,
};
