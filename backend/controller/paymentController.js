const razorpay = require("../config/razorpay");
const crypto = require("crypto");

// Create Razorpay Order
const createOrder = async (req, res) => {
    try {
        const { amount } = req.body;

        if (!Number.isInteger(amount) || amount < 1 || amount > 100000) {
            return res.status(400).json({
                message: "Invalid amount"
            });
        }

        const options = {
            amount: amount * 100,
            currency: "INR",
            receipt: `receipt_${Date.now()}`
        };

        const order = await razorpay.orders.create(options);

        res.status(200).json({
            success: true,
            order,
            keyId: process.env.RAZORPAY_KEY_ID
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to create order"
        });
    }
};


// Verify Payment
const verifyPayment = async (req, res) => {
    try {
        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        } = req.body;

        if (
            typeof razorpay_order_id !== "string" ||
            typeof razorpay_payment_id !== "string" ||
            typeof razorpay_signature !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Incomplete payment details"
            });
        }

        const generatedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(razorpay_order_id + "|" + razorpay_payment_id)
            .digest("hex");

        const signatureBuffer = Buffer.from(razorpay_signature, "utf8");
        const generatedBuffer = Buffer.from(generatedSignature, "utf8");
        const isValid = signatureBuffer.length === generatedBuffer.length &&
            crypto.timingSafeEqual(generatedBuffer, signatureBuffer);

        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: "Payment verification failed"
            });
        }

        const [order, payment] = await Promise.all([
            razorpay.orders.fetch(razorpay_order_id),
            razorpay.payments.fetch(razorpay_payment_id)
        ]);

        if (
            payment.order_id !== razorpay_order_id ||
            payment.status !== "captured" ||
            !Number.isInteger(order.amount) ||
            !Number.isInteger(payment.amount) ||
            payment.amount !== order.amount
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment does not match the order"
            });
        }

        res.status(200).json({
            success: true,
            message: "Payment verified successfully"
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Payment verification error"
        });
    }
};

module.exports = {
    createOrder,
    verifyPayment
};