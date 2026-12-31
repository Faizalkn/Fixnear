const express = require("express");
const router = express.Router();
const validateToken = require("../middleware/validateToken");
const authorizeRole = require("../middleware/authorizeRole");

const {
    createOrder,
    verifyPayment
} = require("../controller/paymentController");

router.post("/create-order", validateToken, authorizeRole("USER"), createOrder);
router.post("/verify-payment", validateToken, authorizeRole("USER"), verifyPayment);

module.exports = router;