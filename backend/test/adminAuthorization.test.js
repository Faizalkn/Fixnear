const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const routes = require("../routes/Regrouter");
const errorHandler = require("../middleware/errorHandler");

test("admin API routes reject unauthenticated requests", async (t) => {
  const app = express();
  app.use(express.json());
  app.use("/api", routes);
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const listener = app.listen(0, () => resolve(listener));
  });
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  const { port } = server.address();
  const paths = [
    "/api/admin/dashboard",
    "/api/admin/complaints",
    "/api/admin/users",
    "/api/admin/employees",
    "/api/admin/departments",
    "/api/admin/notifications",
    "/api/admin/reports",
    "/api/admin/activity",
  ];

  for (const path of paths) {
    const response = await fetch(`http://127.0.0.1:${port}${path}`);
    assert.equal(response.status, 401, `${path} should require authentication`);
  }
});
