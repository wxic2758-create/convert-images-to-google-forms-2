import { entityIconPath } from "../../lib/content";
import type { NativeRouteProps } from "./registry";
import { SiteShell } from "./SiteShell";
import { renderInlineCopy } from "./copy";

function planBadge(title: string, body: string): { label: string; featured: boolean; isFree: boolean } {
  const isFree = title.trim().toLowerCase() === "free";
  const isYearly = /\ba year\b|\bannual\b/i.test(body);
  const isRecommended = /\brecommended\b/i.test(body);
  if (isFree) return { label: "Available now", featured: false, isFree: true };
  if (isRecommended) return { label: "Recommended · Coming soon", featured: true, isFree: false };
  if (isYearly) return { label: "Annual · Coming soon", featured: false, isFree: false };
  return { label: "Monthly · Coming soon", featured: false, isFree: false };
}

export function PricingPage({ route, content, config }: NativeRouteProps) {
  const byId = (id: string) => content.sections.find((section) => section.id === id);
  const plansSection = byId("plans");
  const comparisonSection = byId("comparison");
  const checkoutTrustSection = byId("checkout-trust");

  return (
    <SiteShell route={route} config={config}>
      <section className="hero-block">
        <h1>{content.h1}</h1>
        <p className="hero-lede">{renderInlineCopy(content.heroText)}</p>
        {content.ctas.length > 0 ? (
          <div className="cta-row">
            {content.ctas.map((cta) => (
              <a
                key={`${cta.label}-${cta.href}`}
                href={cta.href}
                className={cta.primary ? "button" : "button secondary"}
              >
                {cta.label}
              </a>
            ))}
          </div>
        ) : null}
      </section>

      {plansSection ? (
        <section id={plansSection.id} aria-labelledby={`${plansSection.id}-heading`}>
          <h2 id={`${plansSection.id}-heading`}>{plansSection.title}</h2>
          {plansSection.body ? <p>{renderInlineCopy(plansSection.body)}</p> : null}

          <div className="plan-grid">
            {(plansSection.items ?? []).map((item, idx) => {
              const meta = planBadge(item.title, item.body);
              return (
                <article
                  key={`${item.title}-${idx}`}
                  className={`plan-card${meta.featured ? " is-featured" : ""}`}
                >
                  <div>
                    <span className="plan-pill">{meta.label}</span>
                    <h3>{item.title}</h3>
                    <p style={{ margin: 0 }}>{renderInlineCopy(item.body)}</p>
                  </div>

                  <div>
                    {meta.isFree ? (
                      <a href="/" className="button" style={{ width: "100%" }}>
                        Convert a worksheet free
                      </a>
                    ) : (
                      <a href="/contact/" className="button secondary" style={{ width: "100%" }}>
                        Contact for early access
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {comparisonSection && comparisonSection.table ? (
        <section
          id={comparisonSection.id}
          className="surface-card"
          aria-labelledby={`${comparisonSection.id}-heading`}
        >
          <h2 id={`${comparisonSection.id}-heading`}>{comparisonSection.title}</h2>
          {comparisonSection.body ? <p>{renderInlineCopy(comparisonSection.body)}</p> : null}

          <table className="comparison-desktop">
            <thead>
              <tr>
                {comparisonSection.table.columns.map((col) => (
                  <th key={col} scope="col">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparisonSection.table.rows.map((row, rowIdx) => {
                const featureName = row.cells[0] ?? "";
                const icon = entityIconPath(row.recordKey ?? featureName);
                return (
                  <tr key={`${featureName}-${rowIdx}`}>
                    <th scope="row">
                      <span className="feature-cell">
                        {icon ? (
                          <img
                            src={icon}
                            alt=""
                            width={24}
                            height={24}
                            className="entity-icon"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{featureName}</span>
                      </span>
                    </th>
                    {row.cells.slice(1).map((cell, cIdx) => (
                      <td key={cIdx}>{cell}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="comparison-mobile" aria-label={comparisonSection.title}>
            {comparisonSection.table.rows.map((row, rowIdx) => {
              const featureName = row.cells[0] ?? "";
              const icon = entityIconPath(row.recordKey ?? featureName);
              const tierColumns = comparisonSection.table?.columns.slice(1) ?? [];
              return (
                <article key={`mobile-${featureName}-${rowIdx}`} className="comparison-mobile-card">
                  <div className="feature-cell">
                    {icon ? (
                      <img
                        src={icon}
                        alt=""
                        width={24}
                        height={24}
                        className="entity-icon"
                        aria-hidden="true"
                      />
                    ) : null}
                    <strong>{featureName}</strong>
                  </div>
                  <dl className="comparison-mobile-dl">
                    {tierColumns.map((tier, tIdx) => (
                      <div key={tier}>
                        <dt>{tier}</dt>
                        <dd>{row.cells[tIdx + 1] ?? "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      <section id={checkoutTrustSection?.id ?? "checkout-trust"} aria-labelledby="pricing-faq-heading">
        {checkoutTrustSection ? (
          <div className="surface-card" style={{ marginBottom: 20 }}>
            <h2 id="pricing-faq-heading">{checkoutTrustSection.title}</h2>
            <p style={{ margin: 0 }}>{renderInlineCopy(checkoutTrustSection.body)}</p>
            <p style={{ margin: "10px 0 0", fontSize: 16, color: "var(--text-muted)" }}>
              Paid multi-page subscriptions are not open for online checkout yet. The single-worksheet converter is free to use today without an account.
            </p>
          </div>
        ) : (
          <h2 id="pricing-faq-heading">Billing questions</h2>
        )}

        {content.faq?.length ? (
          <div className="faq-list">
            {content.faq.map((entry) => (
              <details key={entry.question} className="faq-item" open>
                <summary>{entry.question}</summary>
                <p className="faq-answer">{renderInlineCopy(entry.answer)}</p>
              </details>
            ))}
          </div>
        ) : null}
      </section>
    </SiteShell>
  );
}
