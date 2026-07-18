const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const pool = require("../postgres_auth");
router.get("/test", (req, res) => {
  res.json({ message: "Test route is working!" });
});

router.post("/register", async (req, res) => {
  const { username, password } = req.body;

  const client = await pool.connect();
  try {
    const usernameInput = username.trim().toLowerCase();

    const existingUser = await client.query("SELECT * FROM users WHERE username = $1", [usernameInput]);

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ message: "Username already exists" });
    }

    await client.query("BEGIN");

    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const userResult = await client.query("INSERT INTO users(username) VALUES($1) RETURNING user_id", [usernameInput]);
    const userId = userResult.rows[0].user_id;

    await client.query("INSERT INTO users_auth(password, auth_id, user_id) VALUES($1, gen_random_uuid(), $2)", [hashedPassword, userId]);

    await client.query("COMMIT");

    const token = jwt.sign({ user: usernameInput }, process.env.JWT_SECRET, { expiresIn: "24h" });

    res.status(200).json({ message: "User registered successfully", token, user: usernameInput });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ message: "Server error" });
  } finally {
    client.release();
  }
});

router.post("/login", async (req, res) => {
  const { username, password } = req.body;

  try {
    const usernameInput = username.trim().toLowerCase();

    const userQuery = await pool.query(
      `SELECT ua.password, u.* 
       FROM users_auth ua
       JOIN users u ON ua.user_id = u.user_id
       WHERE u.username = $1`,
      [usernameInput],
    );

    if (userQuery.rows.length === 0) {
      return res.status(401).json({ message: "Invalid username or password" });
    }

    const user = userQuery.rows[0];

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid username or password" });
    }

    const token = jwt.sign({ user: user.username, user_id: user.user_id }, process.env.JWT_SECRET, { expiresIn: "24h" });
    console.log(user);
    res.status(200).json({ message: "Logged in successfully", token, user: user.username });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/validate", async (req, res) => {
  const { token } = req.body;

  try {
    if (!token) {
      return res.status(401).json({ message: "No token provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    return res.status(200).json({
      message: "Token is valid",
      user: decoded,
    });
  } catch (error) {
    console.error(error);
    return res.status(401).json({ message: "Invalid or expired token" });
  }
});

module.exports = router;
