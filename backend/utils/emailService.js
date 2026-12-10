
const nodemailer = require("nodemailer");
const mongoose = require("mongoose");
const Notification = require("../models/notificationModel");

const recordEmailNotification = async (entry) => {
  if (mongoose.connection.readyState !== 1) {
    console.error("Email notification history unavailable: database is disconnected");
    return;
  }
  await Notification.create({ channel: "email", ...entry });
};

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

const sendEmail = async ({
  to,
  subject,
  html,
  event = "Email notification",
  relatedIssue = null,
  initiatedBy = null,
}) => {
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
    await recordEmailNotification({
      recipient: String(to),
      event,
      status: "sent",
      messageId: info.messageId,
      relatedIssue,
      initiatedBy,
    }).catch((historyError) => {
      console.error("Unable to record email notification:", historyError.message);
    });
    return { success: true };
  } catch (error) {
    console.error("Email sending failed:", error.message);
    await recordEmailNotification({
      recipient: String(to || ""),
      event,
      status: "failed",
      failureReason: error.message,
      relatedIssue,
      initiatedBy,
    }).catch((historyError) => {
      console.error("Unable to record failed email notification:", historyError.message);
    });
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

const sendComplaintRegisteredEmail = async ({
  to,
  name,
  complaintId,
  category,
  address,
  date,
  status,
  relatedIssue = null,
}) => {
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
    event: "Complaint registered",
    relatedIssue,
  });
};

const getLoginUrl = () =>
  `${String(process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "")}/login`;

const buildUserRegistrationEmail = ({ name, email, registrationDate }) => ({
  subject: "Welcome to FixNear - Your Account Is Ready",
  html: `
    <div style="font-family: Arial, sans-serif; color: #202124; line-height: 1.6;">
      <h2>Dear ${escapeHtml(name)},</h2>
      <p>Welcome to <strong>FixNear!</strong></p>
      <p>Your account has been successfully created. Thank you for joining our platform and taking a step towards building a better and cleaner community.</p>
      <p>You can now log in to your FixNear account to:</p>
      <ul>
        <li>Report local issues in your area.</li>
        <li>Track the status of reported issues.</li>
        <li>Receive updates and notifications.</li>
        <li>View your complaint history.</li>
      </ul>
      <h3>Your Account Details</h3>
      <p><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Registration Date:</strong> ${escapeHtml(registrationDate)}</p>
      <p>You can access your account here: <a href="${escapeHtml(getLoginUrl())}">${escapeHtml(getLoginUrl())}</a></p>
      <p>If you did not create this account, please contact our support team.</p>
      <p>Thank you for being part of FixNear!</p>
      <p>Regards,<br><strong>Team FixNear</strong><br>Local Problem Reporting &amp; Resolution Platform</p>
    </div>
  `,
});

const sendUserRegistrationEmail = async ({ to, name, email, registrationDate }) => {
  const template = buildUserRegistrationEmail({
    name,
    email,
    registrationDate,
  });
  return sendEmail({
    to,
    subject: template.subject,
    html: template.html,
    event: "User registration",
  });
};

const buildEmployeeRegistrationEmail = ({
  name,
  email,
  employeeId,
  department,
  registrationDate,
}) => ({
  subject: "Welcome to FixNear - Employee Registration Received",
  html: `
    <div style="font-family: Arial, sans-serif; color: #202124; line-height: 1.6;">
      <h2>Dear ${escapeHtml(name)},</h2>
      <p>Welcome to <strong>FixNear!</strong></p>
      <p>Your government employee registration has been successfully submitted. Your account is currently awaiting administrator verification.</p>
      <p>After verification, you can log in to:</p>
      <ul>
        <li>View complaints routed to your department.</li>
        <li>Claim and update assigned issues.</li>
        <li>Track complaint progress and resolution status.</li>
        <li>Receive department-related updates.</li>
      </ul>
      <h3>Your Account Details</h3>
      <p><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Employee ID:</strong> ${escapeHtml(employeeId)}</p>
      <p><strong>Department:</strong> ${escapeHtml(department)}</p>
      <p><strong>Registration Date:</strong> ${escapeHtml(registrationDate)}</p>
      <p>Login page: <a href="${escapeHtml(getLoginUrl())}">${escapeHtml(getLoginUrl())}</a></p>
      <p>If you did not create this account, please contact our support team.</p>
      <p>Thank you for joining FixNear!</p>
      <p>Regards,<br><strong>Team FixNear</strong><br>Local Problem Reporting &amp; Resolution Platform</p>
    </div>
  `,
});

const sendEmployeeRegistrationEmail = async ({
  to,
  name,
  email,
  employeeId,
  department,
  registrationDate,
}) => {
  const template = buildEmployeeRegistrationEmail({
    name,
    email,
    employeeId,
    department,
    registrationDate,
  });
  return sendEmail({
    to,
    subject: template.subject,
    html: template.html,
    event: "Government employee registration",
  });
};

module.exports = {
  sendEmail,
  verifyEmailService,
  buildComplaintRegisteredEmail,
  sendComplaintRegisteredEmail,
  buildUserRegistrationEmail,
  sendUserRegistrationEmail,
  buildEmployeeRegistrationEmail,
  sendEmployeeRegistrationEmail,
};
