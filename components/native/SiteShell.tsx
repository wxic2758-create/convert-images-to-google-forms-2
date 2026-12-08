import type { ReactNode } from "react";
import { normalizeRoutePath, type Route, type SiteConfig } from "../../lib/site-config";

type SiteShellProps = {
  route: Route;
  config: SiteConfig;
  children: ReactNode;
};

export function SiteShell({ route, config, children }: SiteShellProps) {
  const currentPath = normalizeRoutePath(route.path);
  const footerGroups = config.footerGroups ?? [];

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <header className="site-header">
        <div className="container site-header-inner">
          <a href="/" className="brand-link">
            {config.brandLogo ? (
              <img
                src={config.brandLogo}
                alt=""
                width={30}
                height={30}
                className="brand-logo"
                aria-hidden="true"
              />
            ) : null}
            <span>{config.brandName}</span>
          </a>

          <nav className="site-nav" aria-label="Primary">
            {config.nav.map((item) => {
              const active = normalizeRoutePath(item.href) === currentPath;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className="nav-link"
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="main" className="container page-main">
        {children}
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <a href="/" className="footer-brand">
                {config.brandLogo ? (
                  <img
                    src={config.brandLogo}
                    alt=""
                    width={26}
                    height={26}
                    className="brand-logo"
                    aria-hidden="true"
                  />
                ) : null}
                <span>{config.brandName}</span>
              </a>
              <p className="footer-desc">{config.description}</p>
            </div>

            {footerGroups.map((group) => (
              <div key={group.title}>
                <h2 className="footer-col-title">{group.title}</h2>
                <ul className="footer-links">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <a href={link.href}>{link.label}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {config.footerNote ? (
            <div className="footer-bottom">
              <p style={{ margin: 0 }}>{config.footerNote}</p>
            </div>
          ) : null}
        </div>
      </footer>
    </div>
  );
}
