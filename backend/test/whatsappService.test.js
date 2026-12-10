const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildComplaintRegisteredPayload,
  sendComplaintRegisteredWhatsApp,
} = require("../utils/whatsappService");

test("complaint WhatsApp payload uses opted-in recipient and approved template parameters", () => {
  const payload = buildComplaintRegisteredPayload({
    to: "9876543210",
    name: "Faizal",
    complaintId: "FN-2026-00125",
    category: "Road Damage",
    address: "Kottayam, Kerala",
    date: "09 December 2026",
    status: "Pending",
    countryCode: "91",
    templateName: "complaint_registered",
    languageCode: "en",
  });

  assert.equal(payload.messaging_product, "whatsapp");
  assert.equal(payload.to, "919876543210");
  assert.equal(payload.type, "template");
  assert.equal(payload.template.name, "complaint_registered");
  assert.equal(payload.template.language.code, "en");
  assert.deepEqual(
    payload.template.components[0].parameters.map(({ text }) => text),
    [
      "Faizal",
      "FN-2026-00125",
      "Road Damage",
      "Kottayam, Kerala",
      "09 December 2026",
      "Pending",
    ]
  );
});

test("complaint WhatsApp payload rejects a missing recipient number", () => {
  assert.throws(
    () =>
      buildComplaintRegisteredPayload({
        to: "",
        name: "Faizal",
        complaintId: "FN-2026-00125",
        category: "Road Damage",
        address: "Kottayam, Kerala",
        date: "09 December 2026",
        status: "Pending",
      }),
    /valid WhatsApp recipient phone number/
  );
});

test("complaint WhatsApp sender calls Meta with the configured template", async () => {
  const envKeys = [
    "WHATSAPP_ACCESS_TOKEN",
    "WHATSAPP_PHONE_NUMBER_ID",
    "WHATSAPP_API_VERSION",
    "WHATSAPP_COUNTRY_CODE",
    "WHATSAPP_COMPLAINT_TEMPLATE_NAME",
    "WHATSAPP_TEMPLATE_LANGUAGE",
  ];
  const originalEnv = Object.fromEntries(
    envKeys.map((key) => [key, process.env[key]])
  );
  const originalFetch = global.fetch;
  let requestUrl;
  let requestOptions;

  try {
    process.env.WHATSAPP_ACCESS_TOKEN = "test-token";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "test-phone-number-id";
    process.env.WHATSAPP_API_VERSION = "v99.0";
    process.env.WHATSAPP_COUNTRY_CODE = "91";
    process.env.WHATSAPP_COMPLAINT_TEMPLATE_NAME = "complaint_registered";
    process.env.WHATSAPP_TEMPLATE_LANGUAGE = "en";
    global.fetch = async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return {
        ok: true,
        json: async () => ({ messages: [{ id: "wamid.test" }] }),
      };
    };

    const result = await sendComplaintRegisteredWhatsApp({
      to: "9876543210",
      name: "Faizal",
      complaintId: "FN-2026-00125",
      category: "Road Damage",
      address: "Kottayam, Kerala",
      date: "09 December 2026",
      status: "Pending",
    });

    assert.equal(
      requestUrl,
      "https://graph.facebook.com/v99.0/test-phone-number-id/messages"
    );
    assert.equal(requestOptions.method, "POST");
    assert.equal(requestOptions.headers.Authorization, "Bearer test-token");
    assert.equal(result.success, true);
    assert.equal(result.messageId, "wamid.test");
  } finally {
    global.fetch = originalFetch;
    for (const key of envKeys) {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    }
  }
});
