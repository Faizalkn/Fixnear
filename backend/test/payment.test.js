const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const express = require("express");
const jwt = require("jsonwebtoken");

test("Razorpay payment routes create and verify an order", async (t) => {
  process.env.RAZORPAY_KEY_ID = "rzp_test_key";
  process.env.RAZORPAY_KEY_SECRET = "test_secret";
  process.env.ACCESS_TOKEN_SECRET = "access_secret";

  const razorpayPath = require.resolve("../config/razorpay");
  const fakeRazorpay = {
    orders: {
      create: async (options) => ({
        id: "order_test",
        amount: options.amount,
        currency: options.currency,
      }),
      fetch: async () => ({
        id: "order_test",
        amount: 899900,
        currency: "INR",
      }),
    },
    payments: {
      fetch: async () => ({
        id: "pay_test",
        order_id: "order_test",
        amount: 899900,
        status: "captured",
      }),
    },
  };
  require.cache[razorpayPath] = {
    id: razorpayPath,
    filename: razorpayPath,
    loaded: true,
    exports: fakeRazorpay,
  };

  const routes = require("../routes/paymentRoutes");
  const app = express();
  app.use(express.json());
  app.use("/api/payment", routes);

  const server = await new Promise((resolve) => {
    const listener = app.listen(0, () => resolve(listener));
  });
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  const token = jwt.sign(
    { userId: "test-user", role: "USER" },
    process.env.ACCESS_TOKEN_SECRET
  );
  const headers = {
    "content-type": "application/json",
    authorization: `Bearer ${token}`,
  };
  const { port } = server.address();

  const invalidResponse = await fetch(
    `http://127.0.0.1:${port}/api/payment/create-order`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ amount: 0 }),
    }
  );
  assert.equal(invalidResponse.status, 400);

  const createResponse = await fetch(
    `http://127.0.0.1:${port}/api/payment/create-order`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ amount: 8999 }),
    }
  );
  assert.equal(createResponse.status, 200);
  const created = await createResponse.json();
  assert.equal(created.order.amount, 899900);
  assert.equal(created.keyId, "rzp_test_key");

  const signature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update("order_test|pay_test")
    .digest("hex");

  const verifyResponse = await fetch(
    `http://127.0.0.1:${port}/api/payment/verify-payment`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        razorpay_order_id: "order_test",
        razorpay_payment_id: "pay_test",
        razorpay_signature: signature,
      }),
    }
  );
  assert.equal(verifyResponse.status, 200);
  assert.equal((await verifyResponse.json()).success, true);
});
