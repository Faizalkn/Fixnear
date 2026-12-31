const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");

process.env.FRONTEND_URL = "https://fixnear-frontend-yb7l.onrender.com/";
process.env.ACCESS_TOKEN_SECRET = randomUUID();
process.env.REFRESH_TOKEN_SECRET = randomUUID();
const Session = require("../models/sessionModel");
const createAuthSession = require("../utils/createAuthSession");
const routes = require("../routes/Regrouter");
const validate = require("../middleware/validateToken");
const { frontendOrigin } = require("../utils/refreshCookie");

test("expired access token refreshes across Render sites and logout revokes the session", async t => {
  let session;
  t.mock.method(Session, "create", async data => { session = data; });
  t.mock.method(Session, "findOne", async filter =>
    !session.isRevoked && filter.sessionId === session.sessionId &&
    filter.refreshTokenHash === session.refreshTokenHash ? session : null);
  t.mock.method(Session, "updateOne", async () => { session.isRevoked = true; });
  const app = express();
  const user = { _id: randomUUID(), role: "USER" };
  app.post("/start", async (req, res) => {
    await createAuthSession(user, res);
    res.end();
  });
  app.get("/protected", validate, (req, res) => res.sendStatus(200));
  app.use("/api", routes);
  app.use(require("../middleware/errorHandler"));
  const server = app.listen(0, "127.0.0.1");
  await require("node:events").once(server, "listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  const start = await fetch(base + "/start", { method: "POST" });
  const header = start.headers.get("set-cookie");
  const cookie = header.split(";")[0];
  const post = (path, origin = frontendOrigin) => fetch(base + "/api/" + path, {
    method: "POST", headers: { origin, cookie },
  });
  const protectedRequest = token => fetch(base + "/protected", {
    headers: { authorization: "Bearer " + token },
  });
  const expired = jwt.sign({ userId: user._id, role: user.role },
    process.env.ACCESS_TOKEN_SECRET, { expiresIn: -1 });
  assert.equal((await protectedRequest(expired)).status, 401);
  assert.equal((await post("refresh", "https://untrusted.example")).status, 403);
  const renewed = await post("refresh");
  assert.equal(renewed.status, 200);
  assert.equal((await protectedRequest((await renewed.json()).accessToken)).status, 200);
  const logout = await post("logout");
  assert.equal(logout.status, 200);
  for (const value of [header, logout.headers.get("set-cookie")]) {
    for (const flag of ["Secure", "HttpOnly", "SameSite=None", "Partitioned", "Path=/"]) {
      assert.ok(value.split("; ").includes(flag), flag);
    }
  }
  assert.equal((await post("refresh")).status, 401);
});
