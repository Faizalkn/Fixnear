const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../models/userModel");
const Issue = require("../models/issueReport");
const Employee = require("../models/govEmployeeModel");
const mail = require("../utils/emailService");
const whatsapp = require("../utils/whatsappService");
const { processNext } = require("../utils/notificationQueue");
const { checkRegistration } = require("../utils/registration");
const { withTimeout } = require("../utils/requestTiming");

function query(value) {
  return { select: () => ({ lean: async () => value }) };
}

function job(t, Model, data) {
  const record = {
    _id: "123456", createdAt: new Date(), notificationAttempts: 0,
    notificationDue: new Date(), ...data,
  };
  t.mock.method(Model, "findOneAndUpdate", (filter, update, options) => {
    assert.equal(options.timestamps, false);
    if (!(record.notificationDue <= filter.notificationDue.$lte)) return query(null);
    record.notificationDue = update.$set.notificationDue;
    record.notificationAttempts += update.$inc.notificationAttempts;
    return query({ ...record });
  });
  t.mock.method(Model, "updateOne", async (filter, update, options) => {
    assert.equal(options.timestamps, false);
    assert.equal(filter.notificationDue, record.notificationDue);
    Object.assign(record, update.$set);
    for (const key of Object.keys(update.$unset || {})) delete record[key];
  });
  return record;
}

test("only the failed complaint channel retries, with one active lease", async (t) => {
  const record = job(t, Issue, { userId: "user" });
  t.mock.method(User, "findById", () => query({
    name: "Example", email: "user@example.com", phone: 9876543210,
    whatsappNotificationsOptIn: true,
  }));
  const email = t.mock.method(mail, "sendComplaintRegisteredEmail", async () => ({ success: true }));
  const message = t.mock.method(whatsapp, "sendComplaintRegisteredWhatsApp",
    async () => ({ success: false, retryable: true }));
  assert.deepEqual(await Promise.all([processNext(Issue), processNext(Issue)]), [true, false]);
  assert.equal(record.emailComplete, true);
  assert.equal(record.whatsappComplete, false);
  assert.equal(await processNext(Issue), false);
  record.notificationDue = new Date(0);
  message.mock.mockImplementation(async () => ({ success: true }));
  await processNext(Issue);
  assert.equal(email.mock.callCount(), 1);
  assert.equal(message.mock.callCount(), 2);
  assert.equal(record.notificationDue, undefined);
});

test("an opted-out user gets only the complaint email", async (t) => {
  job(t, Issue, { userId: "user" });
  t.mock.method(User, "findById", () => query({
    email: "user@example.com", phone: 9876543210, whatsappNotificationsOptIn: false,
  }));
  const message = t.mock.method(whatsapp, "sendComplaintRegisteredWhatsApp", async () => {});
  const email = t.mock.method(mail, "sendComplaintRegisteredEmail", async () => ({ success: true }));
  await processNext(Issue);
  assert.equal(email.mock.callCount(), 1);
  assert.equal(message.mock.callCount(), 0);
});

test("employee registration jobs recover after lease expiry and stop on permanent errors", async (t) => {
  const record = job(t, Employee, { email: "employee@example.com", employeeId: "EMP123" });
  const send = t.mock.method(mail, "sendEmployeeRegistrationEmail", async () => ({ success: false }));
  record.notificationDue = new Date(Date.now() + 60000);
  assert.equal(await processNext(Employee), false);
  record.notificationDue = new Date(0);
  await processNext(Employee);
  assert.equal(send.mock.calls[0].arguments[0].employeeId, "EMP123");
  assert.equal(record.notificationDue, undefined);
});

test("duplicate email and phone errors retain their status and message", async () => {
  for (const [email, field] of [["user@example.com", "Email"], ["other@example.com", "Phone number"]]) {
    const model = { findOne: () => query({ email }) };
    await assert.rejects(checkRegistration({}, model, "user@example.com", 9876543210, "example-password"),
      { statusCode: 409, message: field + " already exists" });
  }
});

test("a stalled verification cannot hold the request indefinitely", async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 5), { name: "TimeoutError" });
});
