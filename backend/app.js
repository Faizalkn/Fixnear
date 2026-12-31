const express = require('express')
const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '.env') })
const connectdb = require('./config/dbConnection')
const errorHandler =require('./middleware/errorHandler')
const paymentRoutes = require("./routes/paymentRoutes");
const cors = require("cors")
const mongoose = require("mongoose")
const { startOverdueEscalation } = require("./utils/overdueEscalation")
const http = require("http")
const { initializeSocket } = require("./config/socket")
const { startNotificationQueue } = require("./utils/notificationQueue")
const app = express()
const port = process.env.PORT || 5000
let overdueEscalationTimer = null
const startEscalationWorker = () => {
    if (!overdueEscalationTimer) {
        overdueEscalationTimer = startOverdueEscalation()
    }
}
mongoose.connection.on("connected", startEscalationWorker)

const frontendOrigin = process.env.FRONTEND_URL || "http://localhost:5173"
app.use(cors({
        origin: frontendOrigin,
        credentials: true,
    }))
app.use(express.json())
app.use(express.urlencoded({ extended: true }));
app.use("/api/payment", paymentRoutes);
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))
app.use('/api',require('./routes/Regrouter'))

app.use(errorHandler)

const server = http.createServer(app)

initializeSocket(server, frontendOrigin)

const startServer = async () => {
  try {
    const start = performance.now()
    await connectdb()
    console.info("MongoDB startup ms", Math.round(performance.now() - start))
    startNotificationQueue()
    startEscalationWorker()
    server.listen(port, () => {
      console.log("server is connected", port)
    })
  } catch (error) {
    console.error("Database connection failed:", error.message)
    process.exitCode = 1
  }
}

startServer()
