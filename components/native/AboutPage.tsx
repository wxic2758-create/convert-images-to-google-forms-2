import type { NativeRouteProps } from "./registry";
import { SiteShell } from "./SiteShell";
import { renderInlineCopy } from "./copy";

export function AboutPage({ route, content, config }: NativeRouteProps) {
  const byId = (id: string) => content.sections.find((section) => section.id === id);
  const methodSection = byId("method");
  const scopeSection = byId("scope");
  const operatorSection = byId("operator");
  const extraSections = content.sections.filter(
    (s) => !["method", "scope", "operator"].includes(s.id)
  );

  return (
    <SiteShell route={route} config={config}>
      <section className="hero-block">
        <h1>{content.h1}</h1>
        <p className="hero-lede">{renderInlineCopy(content.heroText)}</p>
      </section>

      {methodSection ? (
        <section id={methodSection.id} className="surface-card" aria-labelledby={`${methodSection.id}-heading`}>
          <h2 id={`${methodSection.id}-heading`}>{methodSection.title}</h2>
          <p style={{ marginBottom: 0 }}>{renderInlineCopy(methodSection.body)}</p>
        </section>
      ) : null}

      <div className="section-grid-2">
        {scopeSection ? (
          <section id={scopeSection.id} className="surface-card" aria-labelledby={`${scopeSection.id}-heading`}>
            <h2 id={`${scopeSection.id}-heading`}>{scopeSection.title}</h2>
            <p style={{ marginBottom: 0 }}>{renderInlineCopy(scopeSection.body)}</p>
          </section>
        ) : null}

        {operatorSection ? (
          <section id={operatorSection.id} className="surface-card" aria-labelledby={`${operatorSection.id}-heading`}>
            <h2 id={`${operatorSection.id}-heading`}>{operatorSection.title}</h2>
            <p style={{ marginBottom: 0 }}>{renderInlineCopy(operatorSection.body)}</p>
          </section>
        ) : null}
      </div>

      {extraSections.map((section) => (
        <section key={section.id} id={section.id} className="surface-card">
          <h2>{section.title}</h2>
          <p style={{ marginBottom: 0 }}>{renderInlineCopy(section.body)}</p>
        </section>
      ))}

      <section className="cta-band" aria-label="Next steps">
        <div>
          <h2>Try the worksheet converter</h2>
          <p>Convert a printed English worksheet photo into editable questions in your browser.</p>
        </div>
        <div className="cta-row" style={{ marginTop: 0 }}>
          <a href="/" className="button">
            Open converter
          </a>
          <a href="/contact/" className="button secondary">
            Contact us
          </a>
        </div>
      </section>
    </SiteShell>
  );
}
