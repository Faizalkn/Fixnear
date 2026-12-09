require('dotenv').config()
const express = require('express')
const path = require('path')
const connectdb = require('./config/dbConnection')
const errorHandler =require('./middleware/errorHandler')
const cors = require("cors")
const app = express()
const port = process.env.PORT || 5000
connectdb()


const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);



app.use(cors({
        origin:"http://localhost:5173",
        credentials: true,
    }))
app.use(express.json())
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))
app.use('/api',require('./routes/Regrouter'))

app.use(errorHandler)

app.listen(port,()=>{
console.log("server is connected",port)
})
