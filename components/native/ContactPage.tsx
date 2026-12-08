"use client";

import { useState, type FormEvent } from "react";
import type { NativeRouteProps } from "./registry";

export function ContactPage({ content }: NativeRouteProps) {
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSending(true);
    setStatus("Sending your message…");
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fields.get("email"), message: fields.get("message"), path: window.location.pathname }),
      });
      if (response.ok && (await response.json()).ok === true) {
        form.reset();
        setStatus("Thank you. Your message has been received.");
      } else {
        setStatus(response.status === 429 ? "Your message was not sent. Please try again later." : "Your message was not sent. Check your email and message, then try again.");
      }
    } catch {
      setStatus("We could not confirm receipt. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  return <main className="container">
    <h1>{content.h1}</h1>
    <p>{content.heroText}</p>
    <form data-shipsite-contact action="/api/_site/contact" method="post" onSubmit={submit}>
      <p><label>Reply email<br /><input type="email" name="email" autoComplete="email" required maxLength={254} /></label></p>
      <p><label>Message<br /><textarea name="message" required rows={5} cols={60} maxLength={4000} /></label></p>
      <button type="submit" disabled={sending}>Send message</button>
      <p data-shipsite-status role="status" aria-live="polite">{status}</p>
    </form>
    {content.sections.map(section => <section key={section.id}>
      <h2>{section.title}</h2>
      <p>{section.body.split(/(\[[^\]]+\]\(\/[^)]*\))/).map((part, i) => {
        const link = /^\[([^\]]+)\]\((\/[^)]*)\)$/.exec(part);
        return link ? <a href={link[2]} key={i}>{link[1]}</a> : part;
      })}</p>
    </section>)}
  </main>;
}
