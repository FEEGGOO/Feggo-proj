import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { errMsg } from "../services/api.js";
import AuthShell from "./AuthShell.jsx";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: "", username: "", email: "", password: "", confirm: "", invite_code: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      const message = await register({
        full_name: form.full_name,
        username: form.username,
        email: form.email,
        password: form.password,
        invite_code: form.invite_code,
      });
      if (message) {
        setInfo(message);
        setBusy(false);
      } else {
        navigate("/", { replace: true });
      }
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  if (info)
    return (
      <AuthShell title="Check your inbox">
        <p className="center">{info}</p>
        <Link className="btn primary block" to="/login">
          Go to log in
        </Link>
      </AuthShell>
    );

  return (
    <AuthShell
      title="Create your account"
      subtitle="You need an account to see and share anything here."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form onSubmit={submit} className="form">
        <label>
          Full name
          <input value={form.full_name} onChange={set("full_name")} maxLength={80} />
        </label>
        <label>
          Username
          <input value={form.username} onChange={set("username")} required minLength={3} maxLength={30} />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={set("email")} required />
        </label>
        <label>
          Family invitation code (optional)
          <input value={form.invite_code} onChange={set("invite_code")} autoComplete="off" />
        </label>
        <label>
          Password (min. 8 characters)
          <input type="password" value={form.password} onChange={set("password")} required minLength={8} />
        </label>
        <label>
          Confirm password
          <input type="password" value={form.confirm} onChange={set("confirm")} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary block" disabled={busy}>
          {busy ? "Creating…" : "Sign up"}
        </button>
      </form>
    </AuthShell>
  );
}
