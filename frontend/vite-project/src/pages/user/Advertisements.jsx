
import React, { useEffect, useState } from "react";
import { apiClient } from "../../config";
import UserSidebar from "./UserSidebar";
import ProfileAvatar from "../../components/ProfileAvatar";
import "./Advertisements.css";

const advertisementRates = {
  7: 8999,
  15: 14999,
  30: 26999,
};

const Advertisements = () => {
  const [userName, setUserName] = useState(
    () => localStorage.getItem("name") || "User"
  );
  const [duration, setDuration] = useState("7");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const [formData, setFormData] = useState({
    businessName: "",
    businessCategory: "",
    businessDescription: "",
    contactPerson: "",
    contactPhone: "",
    contactEmail: "",
    businessWebsite: "",
    businessAddress: "",
  });

  const advertisementPrice = advertisementRates[duration];

  useEffect(() => {
    const syncUserName = () => {
      setUserName(localStorage.getItem("name") || "User");
    };

    window.addEventListener("fixnear-profile-updated", syncUserName);
    return () =>
      window.removeEventListener("fixnear-profile-updated", syncUserName);
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
  };

  const loadRazorpayScript = () =>
    new Promise((resolve, reject) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }

      const script = document.querySelector(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
      );

      if (script) {
        script.addEventListener("load", () => resolve(true));
        script.addEventListener("error", () => reject(new Error("Unable to load Razorpay")));
        return;
      }

      const newScript = document.createElement("script");
      newScript.src = "https://checkout.razorpay.com/v1/checkout.js";
      newScript.onload = () => resolve(true);
      newScript.onerror = () => reject(new Error("Unable to load Razorpay"));
      document.body.appendChild(newScript);
    });

  const handlePayment = async (event) => {
    const form = event.currentTarget.form;
    if (!form || !form.reportValidity()) {
      return;
    }

    setIsProcessingPayment(true);
    setPaymentStatus("");

    try {
      await loadRazorpayScript();

      const { data } = await apiClient.post("/api/payment/create-order", {
        amount: advertisementPrice,
      });

      if (!data?.success || !data?.order?.id) {
        throw new Error("Unable to create payment order");
      }

      const options = {
        key: data.keyId,
        amount: data.order.amount,
        currency: data.order.currency,
        name: "FixNear",
        description: `${duration}-day advertisement`,
        order_id: data.order.id,
        prefill: {
          name: formData.contactPerson,
          email: formData.contactEmail,
          contact: formData.contactPhone,
        },
        theme: { color: "#1858a6" },
        handler: async (response) => {
          try {
            const verification = await apiClient.post(
              "/api/payment/verify-payment",
              response
            );

            if (verification.data?.success) {
              setPaymentStatus("Payment verified successfully.");
            } else {
              throw new Error("Payment verification failed");
            }
          } catch (error) {
            setPaymentStatus(
              error.response?.data?.message ||
                error.message ||
                "Payment verification failed."
            );
          } finally {
            setIsProcessingPayment(false);
          }
        },
        modal: {
          ondismiss: () => setIsProcessingPayment(false),
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.on("payment.failed", (response) => {
        setPaymentStatus(
          response.error?.description || "Payment failed. Please try again."
        );
        setIsProcessingPayment(false);
      });
      razorpay.open();
    } catch (error) {
      setPaymentStatus(
        error.response?.data?.message ||
          error.message ||
          "Unable to start payment."
      );
      setIsProcessingPayment(false);
    }
  };

  return (
    <div className="dashboard-container">
      <UserSidebar />

      <main className="main-content">
        <header className="top-header">
          <div>
            <h2>Advertise With Us</h2>
            <p>Promote your business to people in your local area.</p>
          </div>
          <div className="header-right">
            <div className="user-info">
              <ProfileAvatar name={userName} className="avatar" />
              <div>
                <h4>{userName}</h4>
                <p>Citizen</p>
              </div>
            </div>
          </div>
        </header>

        <div className="advertisement-page">
          {/* Page Introduction */}
          <section className="advertisement-intro">
            <div>
              <span className="advertisement-kicker">
                FOR LOCAL BUSINESSES
              </span>

              <h1>Promote Your Business With FixNear</h1>

              <p>
                Reach nearby residents and help them discover your
                products and services through FixNear.
              </p>
            </div>

            <div className="advertisement-intro-icon">
              <i className="fa-solid fa-store"></i>
            </div>
          </section>

          <form
            className="advertisement-form"
            onSubmit={handleSubmit}
          >
            {/* Business Details */}
            <section className="advertisement-section">
              <div className="advertisement-section-heading">
                <span className="advertisement-step">01</span>

                <div>
                  <h2>Business Details</h2>
                  <p>Enter your business information.</p>
                </div>
              </div>

              <div className="advertisement-fields">
                <div className="advertisement-field">
                  <label htmlFor="businessName">
                    Business Name *
                  </label>

                  <input
                    id="businessName"
                    name="businessName"
                    type="text"
                    placeholder="Enter business name"
                    value={formData.businessName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="advertisement-field">
                  <label htmlFor="businessCategory">
                    Business Category *
                  </label>

                  <select
                    id="businessCategory"
                    name="businessCategory"
                    value={formData.businessCategory}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select category</option>
                    <option value="Food & Dining">Food & Dining</option>
                    <option value="Shopping & Retail">Shopping & Retail</option>
                    <option value="Home Services">Home Services</option>
                    <option value="Health & Wellness">Health & Wellness</option>
                    <option value="Education">Education</option>
                    <option value="Professional Services">
                      Professional Services
                    </option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="advertisement-field full-width">
                  <label htmlFor="businessDescription">
                    Business Description *
                  </label>

                  <textarea
                    id="businessDescription"
                    name="businessDescription"
                    rows="4"
                    maxLength="500"
                    placeholder="Describe your business and the services you provide..."
                    value={formData.businessDescription}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="advertisement-field">
                  <label htmlFor="contactPerson">
                    Contact Person *
                  </label>

                  <input
                    id="contactPerson"
                    name="contactPerson"
                    type="text"
                    placeholder="Enter contact person name"
                    value={formData.contactPerson}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="advertisement-field">
                  <label htmlFor="contactPhone">
                    Phone Number *
                  </label>

                  <input
                    id="contactPhone"
                    name="contactPhone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={formData.contactPhone}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="advertisement-field">
                  <label htmlFor="contactEmail">
                    Email Address *
                  </label>

                  <input
                    id="contactEmail"
                    name="contactEmail"
                    type="email"
                    placeholder="business@example.com"
                    value={formData.contactEmail}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="advertisement-field">
                  <label htmlFor="businessWebsite">
                    Website Link
                  </label>

                  <input
                    id="businessWebsite"
                    name="businessWebsite"
                    type="url"
                    placeholder="https://yourbusiness.com"
                    value={formData.businessWebsite}
                    onChange={handleChange}
                  />
                </div>

                <div className="advertisement-field full-width">
                  <label htmlFor="businessAddress">
                    Business Location *
                  </label>

                  <input
                    id="businessAddress"
                    name="businessAddress"
                    type="text"
                    placeholder="Enter area, city and address"
                    value={formData.businessAddress}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>
            </section>

            {/* Advertisement Images */}
            <section className="advertisement-section">
              <div className="advertisement-section-heading">
                <span className="advertisement-step">02</span>

                <div>
                  <h2>Advertisement Images</h2>
                  <p>Upload your business logo and promotional banner.</p>
                </div>
              </div>

              <div className="advertisement-fields">
                <div className="advertisement-field">
                  <label htmlFor="businessLogo">
                    Business Logo
                  </label>

                  <input
                    id="businessLogo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                  />

                  <small>PNG, JPG or WEBP</small>
                </div>

                <div className="advertisement-field">
                  <label htmlFor="bannerImage">
                    Advertisement Banner *
                  </label>

                  <input
                    id="bannerImage"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    required
                  />

                  <small>Use a clear promotional image.</small>
                </div>
              </div>
            </section>

            {/* Duration and Payment */}
            <section className="advertisement-section">
              <div className="advertisement-section-heading">
                <span className="advertisement-step">03</span>

                <div>
                  <h2>Advertisement Duration</h2>
                  <p>Choose how long your advertisement should run.</p>
                </div>
              </div>

              <div className="advertisement-fields">
                <div className="advertisement-field">
                  <label htmlFor="duration">
                    Select Duration *
                  </label>

                  <select
                    id="duration"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  >
                    <option value="7">7 Days</option>
                    <option value="15">15 Days</option>
                    <option value="30">30 Days</option>
                  </select>
                </div>

                <div className="advertisement-field">
                  <label>Advertisement Amount</label>

                  <div className="advertisement-price">
                    ₹{advertisementPrice.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              <div className="advertisement-payment-info">
                <div>
                  <span>Selected Duration</span>
                  <strong>{duration} Days</strong>
                </div>

                <div>
                  <span>Total Amount</span>
                  <strong>
                    ₹{advertisementPrice.toLocaleString("en-IN")}
                  </strong>
                </div>
              </div>

              <p className="advertisement-pricing-note">
                Advertisement pricing is based on the selected duration.
                Payment is required only after admin approval.
              </p>
            </section>

            {/* Submit and Payment */}
            <div className="advertisement-actions">
              <button
                type="submit"
                className="submit-advertisement-button"
                disabled
                title="Advertisement submissions are not available yet."
              >
                <i className="fa-solid fa-paper-plane"></i>
                Submit Advertisement
              </button>

              <button
                type="button"
                className="advertisement-payment-button"
                disabled={isProcessingPayment}
                onClick={handlePayment}
              >
                <i className="fa-solid fa-lock"></i>
                {isProcessingPayment ? "Processing..." : "Proceed to Payment"}
              </button>
            </div>

            {paymentStatus && (
              <p className="advertisement-unavailable-notice" role="status">
                {paymentStatus}
              </p>
            )}
          </form>

          {/* Information */}
          <section className="advertisement-footer-info">
            <i className="fa-solid fa-shield-halved"></i>

            <div>
              <h3>Admin Verification</h3>
              <p>
                Every advertisement is reviewed by the FixNear admin
                before publication. Once approved, you can complete
                the payment to activate your advertisement.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default Advertisements;
