"use client";

import { useState, type FormEvent } from "react";
import type { NativeRouteProps } from "./registry";
import { SiteShell } from "./SiteShell";
import { renderInlineCopy } from "./copy";

export function ContactPage({ route, content, config }: NativeRouteProps) {
  const [status, setStatus] = useState("");
  const [statusKind, setStatusKind] = useState<"idle" | "success" | "error">("idle");
  const [sending, setSending] = useState(false);

  const byId = (id: string) => content.sections.find((section) => section.id === id);
  const detailsSection = byId("details");
  const boundariesSection = byId("boundaries");
  const extraSections = content.sections.filter((s) => !["details", "boundaries"].includes(s.id));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSending(true);
    setStatusKind("idle");
    setStatus("Sending your message…");
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fields.get("email"),
          message: fields.get("message"),
          path: window.location.pathname,
        }),
      });
      if (response.ok && (await response.json()).ok === true) {
        form.reset();
        setStatusKind("success");
        setStatus("Thank you. Your message has been received.");
      } else {
        setStatusKind("error");
        setStatus(
          response.status === 429
            ? "Your message was not sent. Please try again later."
            : "Your message was not sent. Check your email and message, then try again."
        );
      }
    } catch {
      setStatusKind("error");
      setStatus("We could not confirm receipt. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <SiteShell route={route} config={config}>
      <section className="hero-block">
        <h1>{content.h1}</h1>
        <p className="hero-lede">{renderInlineCopy(content.heroText)}</p>
      </section>

      <div className="split-7-5">
        <section className="surface-card" aria-labelledby="contact-form-heading">
          <h2 id="contact-form-heading">Send a message</h2>
          <form
            data-shipsite-contact=""
            action="/api/_site/contact"
            method="post"
            onSubmit={submit}
            className="contact-form"
          >
            <label className="field-label">
              Reply email
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="you@example.com"
              />
            </label>

            <label className="field-label">
              Message
              <textarea
                name="message"
                required
                rows={5}
                maxLength={4000}
                placeholder="Describe your worksheet question, plan question, or privacy request…"
              />
            </label>

            <div>
              <button type="submit" disabled={sending}>
                {sending ? "Sending…" : "Send message"}
              </button>
            </div>

            {status ? (
              <p
                data-shipsite-status=""
                role="status"
                aria-live="polite"
                className={`status-banner${statusKind === "error" ? " error" : statusKind === "success" ? " success" : ""}`}
                style={{ margin: 0 }}
              >
                {status}
              </p>
            ) : (
              <p data-shipsite-status="" role="status" aria-live="polite" style={{ margin: 0 }} />
            )}
          </form>
        </section>

        <aside style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {detailsSection ? (
            <section id={detailsSection.id} className="surface-card" aria-labelledby={`${detailsSection.id}-heading`}>
              <h2 id={`${detailsSection.id}-heading`}>{detailsSection.title}</h2>
              <p style={{ marginBottom: 0 }}>{renderInlineCopy(detailsSection.body)}</p>
            </section>
          ) : null}

          {boundariesSection ? (
            <section
              id={boundariesSection.id}
              className="surface-card"
              aria-labelledby={`${boundariesSection.id}-heading`}
            >
              <h2 id={`${boundariesSection.id}-heading`}>{boundariesSection.title}</h2>
              <p style={{ marginBottom: 0 }}>{renderInlineCopy(boundariesSection.body)}</p>
            </section>
          ) : null}
        </aside>
      </div>

      {extraSections.map((section) => (
        <section key={section.id} id={section.id} className="surface-card">
          <h2>{section.title}</h2>
          <p style={{ marginBottom: 0 }}>{renderInlineCopy(section.body)}</p>
        </section>
      ))}
    </SiteShell>
  );
}
