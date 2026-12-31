const bcrypt = require("bcrypt");
const { timed } = require("./requestTiming");

const checkRegistration = async (req, Model, email, phone, password) => {
  // Both checks depend only on validated input. Never persist before both finish.
  const [existing, hash] = await Promise.all([
    timed(req, "duplicateLookup", () =>
      Model.findOne({ $or: [{ email }, { phone }] }).select("email").lean()
    ),
    timed(req, "bcrypt", () => bcrypt.hash(password, 10)),
  ]);
  if (existing) {
    const field = existing.email === email ? "Email" : "Phone number";
    throw Object.assign(new Error(field + " already exists"), { statusCode: 409 });
  }
  return hash;
};

module.exports = { checkRegistration };
