import { env } from '@/config/env';

/** Split-screen wrapper shared by the login and registration pages. */
export function AuthLayout({ children }) {
  return (
    <div className="auth-split">
      <aside className="auth-aside" aria-hidden="true" />
      <main className="auth-main">
        <div className="auth-wrap">
          <img className="auth-logo" src="/logo.png" alt={env.companyName} />
          {children}
          <small className="auth-copy">© {new Date().getFullYear()} {env.companyName}</small>
        </div>
      </main>
    </div>
  );
}
