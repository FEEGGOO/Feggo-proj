import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api, { errMsg } from "../services/api.js";
import AuthShell from "./AuthShell.jsx";

/** Handles both steps: /forgot-password (ask for a code) and /reset-password?token=... (set new password) */
export default function ForgotPassword() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [step, setStep] = useState(params.get("token") ? "reset" : "ask");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const ask = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      setMsg(data.message);
      setStep("reset");
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const reset = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/auth/reset-password", { token, password });
      setDone(true);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  if (done)
    return (
      <AuthShell title="Password updated">
        <p className="center">You can log in with your new password now.</p>
        <Link className="btn primary block" to="/login">
          Log in
        </Link>
      </AuthShell>
    );

  return (
    <AuthShell
      title="Reset your password"
      footer={<Link to="/login">Back to log in</Link>}
      subtitle={step === "ask" ? "Enter your email and we will send you a reset link." : undefined}
    >
      {step === "ask" ? (
        <form className="form" onSubmit={ask}>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary block">Send reset link</button>
          <button type="button" className="linklike center" onClick={() => setStep("reset")}>
            I already have a code
          </button>
        </form>
      ) : (
        <form className="form" onSubmit={reset}>
          {msg && <p className="notice">{msg}</p>}
          <label>
            Reset code (from the email)
            <input value={token} onChange={(e) => setToken(e.target.value)} required />
          </label>
          <label>
            New password (min. 8 characters)
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary block">Set new password</button>
        </form>
      )}
    </AuthShell>
  );
}
