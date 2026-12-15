
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { forgotPassword } from "../../lib/api";

export default function ForgotPassword() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const data = await forgotPassword(email);
      setResetToken(data.reset_token);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-container">
      <div className="login-box">
        <h1>Forgot Password</h1>

        <p className="subtitle">
          Enter your registered email to generate a reset token.
        </p>

        {!resetToken ? (
          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="Enter your registered email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {error && (
              <p style={{ color: "red", marginBottom: "15px" }}>
                {error}
              </p>
            )}

            <button type="submit" disabled={loading}>
              {loading ? "Generating..." : "Generate Reset Token"}
            </button>
          </form>
        ) : (
          <div>
            <p style={{ color: "green", marginBottom: "12px" }}>
              Reset token generated successfully.
            </p>

            <div
              style={{
                padding: "12px",
                background: "#f0f0f0",
                borderRadius: "8px",
                overflowWrap: "anywhere",
                color: "#222",
                marginBottom: "15px",
              }}
            >
              {resetToken}
            </div>

            <button
              type="button"
              onClick={() => {
                router.push(
                  `/reset-password?token=${encodeURIComponent(resetToken)}`
                );
              }}
            >
              Continue to Reset Password
            </button>
          </div>
        )}

        <p className="register-text">
          Remember your password?{" "}
          <a href="/">Login</a>
        </p>
      </div>
    </main>
  );
}
