import { useState, useEffect } from "react";
import { useAuth } from "../Context/AuthContext";
import axios from "axios";
import { useNavigate } from "react-router-dom";

export default function Upload() {
  const { token, isAuthLoading } = useAuth();
  const navigate = useNavigate();

  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setMessage("❌ Please select a CSV file!");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axios.post("http://localhost:8000/upload/csv", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: "Bearer " + token,
        },
      });

      setMessage("✅ " + (res.data.message || "Upload successful"));
    } catch (err) {
      console.error(err);
      setMessage("❌ Upload failed");
    }
  };

  return (
    
    <div style={{ display: "flex", justifyContent: "center", marginTop: "50px" }}>
      <form
        onSubmit={handleSubmit}
        style={{
          display: "flex",
          flexDirection: "column",
          width: "400px",
          padding: "20px",
          borderRadius: "12px",
          background: "#fff",
          boxShadow: "0px 4px 10px rgba(0,0,0,0.1)",
        }}>
        <h2 style={{ textAlign: "center", marginBottom: "20px" }}>Upload Bank Statement (CSV)</h2>

        <input type="file" accept=".csv" onChange={(e) => setFile(e.target.files[0])} style={{ marginBottom: "15px" }} />

        <button
          type="submit"
          style={{
            padding: "10px",
            backgroundColor: "blue",
            color: "white",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer",
            fontWeight: "bold",
          }}>
          Upload
        </button>

        {message && <p style={{ marginTop: "15px", textAlign: "center" }}>{message}</p>}
      </form>
    </div>
  );
}
