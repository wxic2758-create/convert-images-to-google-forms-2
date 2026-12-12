import type { NativeRouteProps } from "./registry";
import { SiteShell } from "./SiteShell";
import { WorksheetReviewTool } from "./WorksheetReviewTool";

import { ArrowUp, FileImage, ListChecks, FileOutput } from "lucide-react";
import t from "@/content/ui/en.json";

const icons = [FileImage, ListChecks, FileOutput];

export function HomePage({ route, content, config }: NativeRouteProps) {
  return (
    <SiteShell route={route} config={config}>
      <WorksheetReviewTool title={content.h1} intro={content.heroText} />
      <div className="more">
        <section id="how" className="wrap">
          <h2>{t.how}</h2>
          <p className="how-lede">{content.sections[0].body}</p>
          <div className="steps">
            {content.sections[0].steps?.map(({ title, body }, i) => {
              const Icon = icons[i];
              return (
                <article key={title}>
                  <Icon />
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              );
            })}
          </div>
          <a className="quiz-link" href="/worksheet-to-google-forms-quiz/">
            Walk through a self-grading quiz →
          </a>
        </section>
        <section id="faq" className="wrap">
          <h2>Frequently asked questions</h2>
          {(content.faq ?? []).map(({ question, answer }, i) => (
            <details key={question} className="faq-item">
              <summary>{question}</summary>
              <p className="faq-answer">{answer}</p>
              {i === 5 && (
                <a
                  href="https://support.google.com/docs/answer/2839737?hl=en"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google’s guide to importing questions ↗
                </a>
              )}
              {i === 0 && (
                <a
                  href="https://developers.google.com/apps-script/reference/forms/form-app#create(String,Boolean)"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google Apps Script ↗
                </a>
              )}
            </details>
          ))}
          <a className="button" href="#tool">
            <ArrowUp size={18} />
            Back to converter
          </a>
        </section>
      </div>
    </SiteShell>
  );
}
