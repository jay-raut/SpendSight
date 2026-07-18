require("dotenv").config();
const express = require("express");
const multer = require("multer");
const jwt = require("jsonwebtoken");
const { PutObjectCommand } = require("@aws-sdk/client-s3");
const s3 = require("../s3");
const pool = require("../postgres_auth");
const router = express.Router();

router.post("/statements", async (req, res) => {
  try {
    console.log("Authenticated user:", req.user); // Debugging line to check req.user
    const user_id = req.user.user_id; // Access the authenticated user's ID from the middleware
    const query = `
    SELECT
      u.upload_id,
      u.filename,
      u.created_at,
      u.s3_bucket,
      u.s3_key,
      ps.processing_status_type,
      sft.statement_file_type_name
    FROM user_statement_uploads u

    -- get latest job per upload
    LEFT JOIN LATERAL (
      SELECT *
      FROM user_statement_processing_jobs j
      WHERE j.user_statement_upload_id = u.upload_id
      ORDER BY j.created_at DESC
      LIMIT 1
    ) j ON true

    LEFT JOIN processing_status ps
      ON j.processing_status_id = ps.processing_status_id

    JOIN statement_file_type sft
      ON u.statement_file_type_id = sft.statement_file_type_id

    WHERE u.user_id = $1
    ORDER BY u.created_at DESC;
    `;

    const { rows } = await pool.query(query, [user_id]);

    return res.status(200).json({ statements: rows });
  } catch (err) {
    console.error("Error fetching statements:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
