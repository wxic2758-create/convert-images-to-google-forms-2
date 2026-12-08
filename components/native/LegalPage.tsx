import type { NativeRouteProps } from "./registry";
import { SiteShell } from "./SiteShell";
import { renderInlineCopy } from "./copy";

function LegalDocument({ route, content, config }: NativeRouteProps) {
  return (
    <SiteShell route={route} config={config}>
      <section className="hero-block">
        <h1>{content.h1}</h1>
        <p className="hero-lede">{renderInlineCopy(content.heroText)}</p>
        {content.sections.length > 1 ? (
          <nav className="toc-nav" aria-label="On this page">
            {content.sections.map((section) => (
              <a key={section.id} href={`#${section.id}`} className="toc-link">
                {section.title}
              </a>
            ))}
          </nav>
        ) : null}
      </section>

      <div className="legal-stack">
        {content.sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="surface-card"
            aria-labelledby={`${section.id}-heading`}
          >
            <h2 id={`${section.id}-heading`}>{section.title}</h2>
            <p style={{ marginBottom: section.items?.length ? 16 : 0 }}>
              {renderInlineCopy(section.body)}
            </p>
            {section.items?.length ? (
              <div className="sub-item-list">
                {section.items.map((item) => (
                  <div key={item.title} className="sub-item">
                    <h3>{item.title}</h3>
                    <p style={{ margin: 0 }}>{renderInlineCopy(item.body)}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        ))}
      </div>

      <div>
        <a href="/" className="button secondary">
          Back to worksheet converter
        </a>
      </div>
    </SiteShell>
  );
}

export function PrivacyPage(props: NativeRouteProps) {
  return <LegalDocument {...props} />;
}

export function TermsPage(props: NativeRouteProps) {
  return <LegalDocument {...props} />;
}
