require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const { Pool } = require("pg"); // Import pg
const auth_route = require("./routes/auth_route");
const file_upload_route = require("./routes/file_upload");
const file_route = require("./routes/file");
const mcp_route = require("./routes/mcp_routes");
const authMiddleware = require("./middleware/auth");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

global.pool = pool;

const app = express();
app.use(cors());
app.use(express.json());

app.use("/auth", auth_route); // Mount auth routes before the auth middleware

// Apply auth middleware to all routes below this should be changed to only apply to routes that need it maybe in a seperate file?
app.use("/upload", authMiddleware, file_upload_route);
app.use("/file", authMiddleware, file_route);
app.use("/mcp", mcp_route);
app.get("/", (req, res) => {
  res.send("Server is running!");
});

app.listen(8000, () => {
  console.log("Server running on http://localhost:8000");
});
