import { imageDerivatives } from "../../lib/images";
import type { NativeRouteProps } from "./registry";
import { SiteShell } from "./SiteShell";
import { WorksheetReviewTool } from "./WorksheetReviewTool";
import { extractSingleMarkdownLink, renderInlineCopy } from "./copy";

export function HomePage({ route, content, config }: NativeRouteProps) {
  const byId = (id: string) => content.sections.find((section) => section.id === id);
  const stepsSection = byId("image-to-form");
  const permissionsSection = byId("local-review-and-permissions");
  const qualitySection = byId("photo-quality-and-limits");
  const backToToolSection = byId("back-to-tool");

  const toolSpec = config.toolSpecs?.find((spec) => spec.id === "worksheet-review");
  const mediaAsset = config.assetPlan?.find(
    (entry) => entry.role === "section-media" && entry.sectionId === "local-review-and-permissions"
  );
  const mediaSrc = mediaAsset?.path ?? "/images/reading-worksheet.jpg";
  const mediaAlt = mediaAsset?.alt ?? "A teacher reviewing printed pages.";
  const mediaDerivatives = imageDerivatives(mediaSrc);

  const backCta = backToToolSection ? extractSingleMarkdownLink(backToToolSection.body) : null;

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

      <WorksheetReviewTool title={toolSpec?.title} privacyNote={toolSpec?.privacyNote} />

      {stepsSection ? (
        <section id={stepsSection.id} aria-labelledby={`${stepsSection.id}-heading`}>
          <div style={{ marginBottom: 20 }}>
            <h2 id={`${stepsSection.id}-heading`}>{stepsSection.title}</h2>
            <p style={{ margin: 0 }}>{renderInlineCopy(stepsSection.body)}</p>
          </div>
          {stepsSection.steps?.length ? (
            <div className="section-grid-3">
              {stepsSection.steps.map((step, index) => (
                <article key={step.title} className="step-card">
                  <span className="step-badge" aria-hidden="true">
                    {index + 1}
                  </span>
                  <h3>{step.title}</h3>
                  <p style={{ margin: 0 }}>{renderInlineCopy(step.body)}</p>
                </article>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {permissionsSection ? (
        <section id={permissionsSection.id} className="split-7-5" aria-labelledby={`${permissionsSection.id}-heading`}>
          <div className="surface-card">
            <h2 id={`${permissionsSection.id}-heading`}>{permissionsSection.title}</h2>
            <p>{renderInlineCopy(permissionsSection.body)}</p>
            {permissionsSection.items?.length ? (
              <div className="sub-item-list">
                {permissionsSection.items.map((item) => (
                  <div key={item.title} className="sub-item">
                    <h3>{item.title}</h3>
                    <p style={{ margin: 0 }}>{renderInlineCopy(item.body)}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <aside>
            <figure className="media-figure">
              <picture>
                {mediaDerivatives?.sources.map((source) => (
                  <source
                    key={source.type}
                    type={source.type}
                    srcSet={source.srcSet}
                    sizes="(max-width: 900px) 100vw, 42vw"
                  />
                ))}
                <img
                  src={mediaSrc}
                  alt={mediaAlt}
                  width={mediaDerivatives?.width ?? 866}
                  height={mediaDerivatives?.height ?? 1300}
                  loading="lazy"
                />
              </picture>
              <figcaption className="media-caption">{mediaAlt}</figcaption>
            </figure>
          </aside>
        </section>
      ) : null}

      {qualitySection ? (
        <section id={qualitySection.id} className="surface-card" aria-labelledby={`${qualitySection.id}-heading`}>
          <h2 id={`${qualitySection.id}-heading`}>{qualitySection.title}</h2>
          <p>{renderInlineCopy(qualitySection.body)}</p>
          {qualitySection.items?.length ? (
            <div className="sub-item-list">
              {qualitySection.items.map((item) => (
                <div key={item.title} className="sub-item">
                  <h3>{item.title}</h3>
                  <p style={{ margin: 0 }}>{renderInlineCopy(item.body)}</p>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {content.faq?.length ? (
        <section id="faq" aria-labelledby="home-faq-heading">
          <h2 id="home-faq-heading">Frequently asked questions</h2>
          <div className="faq-list">
            {content.faq.map((entry) => (
              <details key={entry.question} className="faq-item" open>
                <summary>{entry.question}</summary>
                <p className="faq-answer">{renderInlineCopy(entry.answer)}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {backToToolSection ? (
        <section id={backToToolSection.id} className="cta-band" aria-labelledby={`${backToToolSection.id}-heading`}>
          <div>
            <h2 id={`${backToToolSection.id}-heading`}>{backToToolSection.title}</h2>
          </div>
          {backCta ? (
            <a href={backCta.href} className="button">
              {backCta.label}
            </a>
          ) : (
            <a href="/#tool" className="button">
              Convert my worksheet
            </a>
          )}
        </section>
      ) : null}
    </SiteShell>
  );
}
