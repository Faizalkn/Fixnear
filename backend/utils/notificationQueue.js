const mongoose = require("mongoose");
const User = require("../models/userModel");
const Employee = require("../models/govEmployeeModel");
const Issue = require("../models/issueReport");
const email = require("./emailService");
const whatsapp = require("./whatsappService");

const models = [User, Employee, Issue];
const active = new Set();
const pending = new Set();

async function deliver(Model, record) {
  if (Model !== Issue) {
    const send = Model === User ? email.sendUserRegistrationEmail : email.sendEmployeeRegistrationEmail;
    const result = await send({
      name: record.name,
      email: record.email,
      to: record.email,
      department: record.department,
      employeeId: record.employeeId,
      registrationDate: record.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" }),
    });
    return { retry: result.retryable === true };
  }

  const user = await User.findById(record.userId)
    .select("name email phone whatsappNotificationsOptIn").lean();
  if (!user) return { retry: false };

  const details = {
    name: user.name,
    complaintId: `FN-${record.createdAt.getFullYear()}-${String(record._id).slice(-5).toUpperCase()}`,
    category: record.category,
    address: record.address,
    date: record.createdAt.toLocaleDateString("en-GB", {
      day: "2-digit", month: "long", year: "numeric",
    }),
    status: record.statusHistory?.[0]?.status || "Pending",
    relatedIssue: record._id,
  };
  const [mail, message] = await Promise.allSettled([
    !record.emailComplete && user.email &&
      email.sendComplaintRegisteredEmail({ ...details, to: user.email }),
    !record.whatsappComplete && user.whatsappNotificationsOptIn && user.phone &&
      whatsapp.sendComplaintRegisteredWhatsApp({
        ...details, to: user.phone, initiatedBy: record.userId,
      }),
  ]);
  const done = (result) => result.status === "fulfilled" && !result.value?.retryable;
  const emailComplete = done(mail);
  const whatsappComplete = done(message);
  return { retry: !emailComplete || !whatsappComplete, emailComplete, whatsappComplete };
}

async function processNext(Model) {
  // The due date doubles as a lease. A crashed worker's job becomes eligible again.
  const lease = new Date(Date.now() + 120000);
  const fields = Model === Issue
    ? "userId category address statusHistory.status +emailComplete +whatsappComplete"
    : "name email department employeeId";
  const record = await Model.findOneAndUpdate(
    { notificationDue: { $lte: new Date() } },
    { $set: { notificationDue: lease }, $inc: { notificationAttempts: 1 } },
    { sort: { notificationDue: 1 }, returnDocument: "after", timestamps: false }
  ).select(fields + " createdAt +notificationAttempts").lean();
  if (!record) return false;

  const start = performance.now();
  let outcome;
  try {
    outcome = await deliver(Model, record);
  } catch {
    console.error("Notification processing failed", Model.modelName);
    outcome = { retry: true };
  }
  const { retry, ...completed } = outcome;
  const attempt = record.notificationAttempts;
  const again = retry && attempt < 4;
  const unset = { notificationDue: 1, notificationAttempts: 1 };
  if (Model === Issue) Object.assign(unset, { emailComplete: 1, whatsappComplete: 1 });
  await Model.updateOne(
    { _id: record._id, notificationDue: lease },
    again
      ? { $set: { ...completed, notificationDue: new Date(Date.now() + 30000 * 2 ** (attempt - 1)) } }
      : { $unset: unset },
    { timestamps: false }
  );
  console.info("Notification timing", Model.modelName, {
    attempt, retry: again, elapsedMs: Math.round(performance.now() - start),
  });
  if (retry && !again) console.error("Notification attempts exhausted", Model.modelName);
  return true;
}

async function drain(Model) {
  if (active.has(Model)) {
    pending.add(Model);
    return;
  }
  active.add(Model);
  try {
    do {
      pending.delete(Model);
      while (mongoose.connection.readyState === 1 && await processNext(Model)) {
        // Process one job per collection at a time.
      }
    } while (pending.has(Model));
  } catch {
    console.error("Notification queue unavailable", Model.modelName);
  } finally {
    active.delete(Model);
  }
}

function startNotificationQueue() {
  const recover = () => models.forEach((model) => void drain(model));
  recover();
  return setInterval(recover, 60000).unref();
}

function notifyAfterResponse(Model) {
  return (req, res, next) => {
    res.once("finish", () => {
      if (res.statusCode < 300) setImmediate(() => void drain(Model));
    });
    next();
  };
}

module.exports = { startNotificationQueue, notifyAfterResponse, processNext };
