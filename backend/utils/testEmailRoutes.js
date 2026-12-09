const express = require("express");
const router = express.Router();

const { sendEmail } = require("./emailService");

const testEmailHandler = async (req, res) => {
  const to =
    req.body?.to ||
    req.query?.to ||
    process.env.TEST_EMAIL_TO ||
    process.env.EMAIL_FROM;

  const result = await sendEmail({
    to,
    subject: "FixNear Email Test",
    html: `
      <h2>Welcome to FixNear</h2>
      <p>Your Brevo email integration is working!</p>
    `,
  });

  return res.status(result.success ? 200 : 502).json(result);
};

router.get("/test-email", testEmailHandler);
router.post("/test-email", testEmailHandler);

module.exports = router;