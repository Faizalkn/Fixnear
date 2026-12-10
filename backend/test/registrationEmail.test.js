const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildUserRegistrationEmail,
  buildEmployeeRegistrationEmail,
} = require("../utils/emailService");

test("user registration email includes account details and login link", () => {
  process.env.FRONTEND_URL = "https://fixnear.example";
  const template = buildUserRegistrationEmail({
    name: "Faizal K",
    email: "faizal@example.com",
    registrationDate: "10 December 2026",
  });

  assert.equal(template.subject, "Welcome to FixNear - Your Account Is Ready");
  assert.match(template.html, /Dear Faizal K/);
  assert.match(template.html, /faizal@example\.com/);
  assert.match(template.html, /10 December 2026/);
  assert.match(template.html, /https:\/\/fixnear\.example\/login/);
});

test("employee registration email includes employee details and verification notice", () => {
  process.env.FRONTEND_URL = "https://fixnear.example";
  const template = buildEmployeeRegistrationEmail({
    name: "Nisha <Admin>",
    email: "nisha@example.com",
    employeeId: "EMP-100",
    department: "Health Department",
    registrationDate: "10 December 2026",
  });

  assert.equal(
    template.subject,
    "Welcome to FixNear - Employee Registration Received"
  );
  assert.match(template.html, /awaiting administrator verification/);
  assert.match(template.html, /EMP-100/);
  assert.match(template.html, /Health Department/);
  assert.match(template.html, /Nisha &lt;Admin&gt;/);
});
