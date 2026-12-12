import { ArrowRight } from "lucide-react";
import { SiteShell } from "./SiteShell";
import type { NativeRouteProps } from "./registry";
import { renderInlineCopy } from "./copy";

export function QuizGuide({ route, config, content }: NativeRouteProps) {
  const demo = content.ctas[0];
  return (
    <SiteShell route={route} config={config}>
      <article className="guide">
        <header className="guide-head">
          <div>
            <h1>{content.h1}</h1>
            <p>{content.heroText}</p>
            <a href={demo.href} className="button">
              {demo.label} <ArrowRight />
            </a>
          </div>
          <img alt="" width="264" height="290" src="/art/paper.svg" />
        </header>
        {content.sections.map((section) => (
          <section key={section.id} id={section.id}>
            <h2>{section.title}</h2>
            <p>{renderInlineCopy(section.body)}</p>
            {section.items && (
              <ol>
                {section.items.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <p>{renderInlineCopy(item.body)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
        <a href="/" className="button">
          Convert your worksheet <ArrowRight />
        </a>
      </article>
    </SiteShell>
  );
}
