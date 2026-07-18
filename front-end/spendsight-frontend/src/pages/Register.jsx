import { useState } from "react";
import { useAuth } from "../Context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    // check if passwords match
    if (password !== confirmPassword) {
      setMessage("❌ Passwords do not match");
      return;
    }

    try {
      const response = await fetch("http://localhost:8000/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage("✅ Registration successful!");
        if (data.token) login(data.token); // auto login if token returned
        setTimeout(() => navigate("/dashboard"), 500);
      } else {
        setMessage("❌ " + (data.message || "Registration failed"));
      }
    } catch (err) {
      console.error(err);
      setMessage("❌ Error connecting to server");
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", marginTop: "100px" }}>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", width: "300px" }}>
        <h2 style={{ textAlign: "center", marginBottom: "20px" }}>Register</h2>

        <input type="text" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} required style={{ marginBottom: "10px", padding: "8px" }} />

        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ marginBottom: "10px", padding: "8px" }} />

        <input type="password" placeholder="Confirm Password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required style={{ marginBottom: "10px", padding: "8px" }} />

        <button type="submit" style={{ padding: "10px", backgroundColor: "blue", color: "white" }}>
          Register
        </button>

        {message && <p style={{ marginTop: "10px", textAlign: "center" }}>{message}</p>}
      </form>
    </div>
  );
}
