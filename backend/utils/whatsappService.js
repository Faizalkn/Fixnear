const buildComplaintRegisteredPayload = ({
  to,
  name,
  complaintId,
  category,
  address,
  date,
  status,
  countryCode = process.env.WHATSAPP_COUNTRY_CODE || "91",
  templateName = process.env.WHATSAPP_COMPLAINT_TEMPLATE_NAME || "fixnear_complaint_registered",
  languageCode = process.env.WHATSAPP_TEMPLATE_LANGUAGE || "en",
}) => {
  const phoneDigits = String(to || "").replace(/\D/g, "");
  const countryDigits = String(countryCode).replace(/\D/g, "");

  if (!phoneDigits || !countryDigits) {
    throw new Error("A valid WhatsApp recipient phone number is required");
  }

  const recipient =
    phoneDigits.startsWith(countryDigits) && phoneDigits.length > 10
      ? phoneDigits
      : `${countryDigits}${phoneDigits}`;

  return {
    messaging_product: "whatsapp",
    to: recipient,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      components: [
        {
          type: "body",
          parameters: [name, complaintId, category, address, date, status].map(
            (text) => ({ type: "text", text: String(text ?? "") })
          ),
        },
      ],
    },
  };
};

const sendComplaintRegisteredWhatsApp = async (details) => {
  try {
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const apiVersion = process.env.WHATSAPP_API_VERSION;
    const missing = [
      ["WHATSAPP_ACCESS_TOKEN", accessToken],
      ["WHATSAPP_PHONE_NUMBER_ID", phoneNumberId],
      ["WHATSAPP_API_VERSION", apiVersion],
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);

    if (missing.length > 0) {
      throw new Error(`Missing WhatsApp configuration: ${missing.join(", ")}`);
    }

    if (!/^v\d+\.\d+$/.test(apiVersion)) {
      throw new Error("WHATSAPP_API_VERSION must look like vXX.X");
    }

    const payload = buildComplaintRegisteredPayload(details);
    const response = await fetch(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      }
    );
    const responseBody = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        responseBody?.error?.message || `Meta WhatsApp API returned ${response.status}`;
      throw Object.assign(new Error(message), {
        retryable: response.status === 429 || response.status >= 500,
      });
    }

    const messageId = responseBody?.messages?.[0]?.id;
    if (!messageId) throw new Error("Missing WhatsApp message ID");
    await recordWhatsAppNotification({
      recipient: payload.to,
      event: "Complaint registered",
      status: "sent",
      messageId,
      relatedIssue: details.relatedIssue || null,
      initiatedBy: details.initiatedBy || null,
    }).catch((historyError) => {
      console.error("Unable to record WhatsApp notification:", historyError.message);
    });

    return {
      success: true,
      messageId,
    };
  } catch (error) {
    console.error("WhatsApp sending failed:", error.message);
    await recordWhatsAppNotification({
      recipient: String(details?.to || ""),
      event: "Complaint registered",
      status: "failed",
      failureReason: error.message,
      relatedIssue: details?.relatedIssue || null,
      initiatedBy: details?.initiatedBy || null,
    }).catch((historyError) => {
      console.error("Unable to record failed WhatsApp notification:", historyError.message);
    });
    const retryable = error.retryable || error.name === "TimeoutError" || error instanceof TypeError;
    return { success: false, error: error.message, ...(retryable && { retryable: true }) };
  }
};

module.exports = {
  buildComplaintRegisteredPayload,
  sendComplaintRegisteredWhatsApp,
};
const mongoose = require("mongoose");
const Notification = require("../models/notificationModel");

const recordWhatsAppNotification = async (entry) => {
  if (mongoose.connection.readyState !== 1) {
    console.error("WhatsApp notification history unavailable: database is disconnected");
    return;
  }
  await Notification.create({ channel: "whatsapp", ...entry });
};

