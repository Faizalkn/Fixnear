const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Notification = require("../models/notificationModel");
const { sendEmail, verifyEmailService } = require("../utils/emailService");

const mail = { to: "user@example.com", subject: "Hello", html: "<p>Hello</p>" };

test.beforeEach((t) => {
  process.env.BREVO_API_KEY = "mock-only";
  process.env.EMAIL_FROM = "sender@example.com";
  process.env.EMAIL_FROM_NAME = "FixNear";
  Object.defineProperty(mongoose.connection, "readyState", { configurable: true, value: 1 });
  t.mock.method(Notification, "create", async () => {});
});

test("verification checks the account without sending", async (t) => {
  t.mock.method(global, "fetch", async () => Response.json({ id: 1 }));
  assert.deepEqual(await verifyEmailService(), { success: true });
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, "https://api.brevo.com/v3/account");
  assert.equal(options.method, "GET");
  assert.equal(options.headers["api-key"], "mock-only");
  assert.equal(options.body, undefined);
});

test("Brevo receives HTML and history stores the message ID", async (t) => {
  t.mock.method(global, "fetch", async () => Response.json({ messageId: "id1" }, { status: 201 }));
  assert.deepEqual(await sendEmail(mail), { success: true });
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(options.method, "POST");
  assert.deepEqual(JSON.parse(options.body), {
    sender: { name: "FixNear", email: "sender@example.com" },
    to: [{ email: mail.to }],
    subject: mail.subject,
    htmlContent: mail.html,
  });
  const [entry] = Notification.create.mock.calls[0].arguments;
  assert.equal(entry.status, "sent");
  assert.equal(entry.messageId, "id1");
});

test("API rejection is recorded without leaking credentials", async (t) => {
  t.mock.method(global, "fetch", async () =>
    Response.json({ message: "Invalid mock-only" }, { status: 401 }));
  await assert.rejects(verifyEmailService(), /401/);
  const result = await sendEmail(mail);
  assert.equal(result.success, false);
  assert.match(result.error, /401/);
  assert.doesNotMatch(result.error, /mock-only/);
  const [entry] = Notification.create.mock.calls[0].arguments;
  assert.equal(entry.status, "failed");
  assert.equal(entry.failureReason, result.error);
});

test("both requests abort at the configured 10-second limit", async (t) => {
  t.mock.method(AbortSignal, "timeout", () => AbortSignal.abort());
  t.mock.method(global, "fetch", async (_, options) => options.signal.throwIfAborted());
  await assert.rejects(verifyEmailService(), /timed out/);
  assert.match((await sendEmail(mail)).error, /timed out/);
  assert.deepEqual(AbortSignal.timeout.mock.calls.map(call => call.arguments[0]), [10000, 10000]);
});
