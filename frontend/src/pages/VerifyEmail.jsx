import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api, { errMsg } from "../services/api.js";
import AuthShell from "./AuthShell.jsx";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const [state, setState] = useState({ loading: true, message: "", error: "" });

  useEffect(() => {
    api
      .post("/auth/verify-email", { token: params.get("token") || "" })
      .then((r) => setState({ loading: false, message: r.data.message, error: "" }))
      .catch((e) => setState({ loading: false, message: "", error: errMsg(e) }));
  }, [params]);

  return (
    <AuthShell title="Email verification">
      {state.loading && <p className="center muted">Verifying…</p>}
      {state.message && <p className="center">{state.message}</p>}
      {state.error && <p className="error center">{state.error}</p>}
      <Link className="btn primary block" to="/">
        Continue
      </Link>
    </AuthShell>
  );
}
