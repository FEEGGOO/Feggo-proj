import { APP_NAME, TAGLINE_1, TAGLINE_2, BRAND_LOGO } from "../brand.js";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand center-brand">
          <img className="brand-logo auth-logo" src={BRAND_LOGO} alt="FEGGO Global Services emblem" />
          <span className="brand-wordmark">{APP_NAME}<small>GLOBAL SERVICES</small></span>
        </div>
        <h1>{title}</h1>
        {subtitle && <p className="muted center">{subtitle}</p>}
        {children}
        {footer && <div className="auth-footer">{footer}</div>}
      </div>
      <p className="auth-tag">
        {TAGLINE_1} {TAGLINE_2}
      </p>
    </div>
  );
}
