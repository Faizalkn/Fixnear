
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./animations.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { connectSocket } from "./socket";
import { GoogleOAuthProvider } from "@react-oauth/google";

connectSocket();

ReactDOM.createRoot(document.getElementById("root")).render(
 <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
  <BrowserRouter>
    <App />
  </BrowserRouter>
</GoogleOAuthProvider>
);
