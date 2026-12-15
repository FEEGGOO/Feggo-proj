import { useCallback, useEffect, useState } from "react";
import api, { errMsg } from "../services/api.js";

const STATES = ["open", "reviewing", "resolved", "dismissed"];

export default function Admin() {
  const [overview, setOverview] = useState(null);
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState("open");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [contentReports, setContentReports] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [summary, queue] = await Promise.all([
        api.get("/admin/overview"),
        api.get(`/admin/reports?status=${status}&per_page=50`),
      ]);
      const [contentQueue, audit] = await Promise.all([api.get("/admin/content-reports?status=open"), api.get("/admin/audit-logs?page=1")]);
      setContentReports(contentQueue.data.reports || []);
      setAuditLogs(audit.data.logs || []);
      setOverview(summary.data);
      setReports(queue.data.reports || []);
    } catch (e) {
      setError(e.response?.status === 403 ? "This account does not have administrator access." : errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const updateReport = async (id, nextStatus) => {
    setBusyId(id);
    try {
      await api.patch(`/admin/reports/${id}`, { status: nextStatus });
      await load();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusyId(null);
    }
  };

  const updateContentReport = async (id, nextStatus) => {
    setBusyId(id);
    try { await api.patch(`/admin/content-reports/${id}`, { status: nextStatus }); await load(); }
    catch (e) { setError(errMsg(e)); }
    finally { setBusyId(null); }
  };

  return (
    <section className="page admin-page">
      <div className="page-heading">
        <div><span className="eyebrow">FEGGO PROJ OPERATIONS</span><h1>Moderation center</h1><p>Review safety reports and protect the community.</p></div>
        <button className="btn" onClick={load} disabled={loading}>Refresh</button>
      </div>
      {error && <div className="notice error" role="alert">{error}</div>}
      {overview && <div className="stats-grid">
        <article className="stat-card"><span>Total accounts</span><strong>{overview.users}</strong></article>
        <article className="stat-card"><span>Active accounts</span><strong>{overview.active_users}</strong></article>
        <article className="stat-card"><span>Open reports</span><strong>{overview.open_reports}</strong></article>
        <article className="stat-card"><span>Being reviewed</span><strong>{overview.reports_under_review}</strong></article>
      </div>}
      <div className="admin-toolbar">
        <h2>Safety reports</h2>
        <label>Filter <select value={status} onChange={(e) => setStatus(e.target.value)}><option value="open">Open</option><option value="reviewing">Reviewing</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option><option value="all">All reports</option></select></label>
      </div>
      <div className="admin-toolbar"><h2>Reported content</h2><span className="muted">{contentReports.length} open cases</span></div>
      {contentReports.length > 0 && <div className="report-list">{contentReports.map((r) => <article className="report-card" key={`content-${r.id}`}>
        <div className="report-top"><strong>{r.content_type} #{r.content_id}</strong><span className={`status-pill status-${r.status}`}>{r.status}</span></div>
        <p><b>Reason:</b> {r.reason} · <span className="muted">by @{r.reporter || "deleted account"}</span></p>
        {r.details && <p className="report-details">{r.details}</p>}
        <div className="report-actions"><span className="muted">{new Date(r.created_at).toLocaleString()}</span><label>Update <select value={r.status} disabled={busyId === r.id} onChange={(e) => updateContentReport(r.id, e.target.value)}>{STATES.map((v) => <option key={v} value={v}>{v}</option>)}</select></label></div>
      </article>)}</div>}
      <div className="admin-toolbar"><h2>Recent audit activity</h2></div>
      {auditLogs.length > 0 && <div className="report-list">{auditLogs.slice(0, 20).map((log) => <article className="report-card" key={`audit-${log.id}`}><strong>{log.action}</strong><p className="muted">{log.actor ? `@${log.actor}` : "System"} · {log.target_type} #{log.target_id || "—"} · {new Date(log.created_at).toLocaleString()}</p>{log.details && <small>{log.details}</small>}</article>)}</div>}
      {loading ? <p className="muted">Loading moderation queue…</p> : reports.length === 0 ? <div className="empty-state"><h3>No reports in this queue</h3><p>New reports will appear here.</p></div> :
        <div className="report-list">{reports.map((report) => <article className="report-card" key={report.id}>
          <div className="report-top"><strong>Report #{report.id} · @{report.reported_user || "deleted account"}</strong><span className={`status-pill status-${report.status}`}>{report.status}</span></div>
          <p><b>Reason:</b> {report.reason} <span className="muted">· Reported by @{report.reporter || "deleted account"}</span></p>
          {report.post_id && <p><b>Post:</b> #{report.post_id}</p>}
          {report.details && <p className="report-details">{report.details}</p>}
          <div className="report-actions"><span className="muted">{new Date(report.created_at).toLocaleString()}</span><label>Update status <select value={report.status} disabled={busyId === report.id} onChange={(e) => updateReport(report.id, e.target.value)}>{STATES.map((value) => <option key={value} value={value}>{value}</option>)}</select></label></div>
        </article>)}</div>}
    </section>
  );
}
