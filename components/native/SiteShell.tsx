"use client";

import { useState, type ReactNode } from "react";
import { FolderOpen, Menu, X } from "lucide-react";
import type { Route, SiteConfig } from "../../lib/site-config";

import t from "@/content/ui/en.json";

type SiteShellProps = {
  route: Route;
  config: SiteConfig;
  children: ReactNode;
};

export function SiteShell({ route, children }: SiteShellProps) {
  const [showMenu, setMenu] = useState(false);
  const home = "/";
  const isHome = route.path === home;
  const link = (target: string) => (isHome ? "" : home) + "#" + target;
  const brand = (
    <a href={isHome ? "#main" : home} className="wordmark" dir="ltr">
      <img src="/brand/logo.svg" alt="" width="40" height="42" />
      <span>
        Form<span>Sprout</span>
      </span>
    </a>
  );
  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        {t.skip}
      </a>
      <header className="mast">
        <div className="wrap mast-inner">
          {brand}
          <nav
            aria-label="Main"
            id="nav"
            className={showMenu ? "visible" : ""}
            onClick={() => setMenu(false)}
          >
            <a href={link("how")}>{t.how}</a>
            <a href={link("examples")}>{t.examples}</a>
            <a href="/pricing/">{t.pricing}</a>
            <a href={link("faq")}>{t.faq}</a>
          </nav>
          <div className="mast-buttons">
            <a className="library" href={link("drafts")} aria-label={t.drafts} onClick={() => setMenu(false)}>
              <FolderOpen size={19} />
              <span>{t.drafts}</span>
            </a>
            <button
              className="icon burger"
              aria-controls="nav"
              aria-expanded={showMenu}
              aria-label={showMenu ? t.close : t.how + ", " + t.examples + ", " + t.faq}
              onClick={() => setMenu(!showMenu)}
            >
              {showMenu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main id="main" className={isHome ? "homepage" : "container page-main"}>
        {children}
      </main>
      <footer className="foot">
        <div className="wrap">
          {brand}
          <nav aria-label="Footer">
            <a href="/worksheet-to-google-forms-quiz/">Quiz guide</a>
            {(["pricing", "about", "contact", "privacy", "terms"] as const).map((k) => (
              <a key={k} href={`/${k}/`} hrefLang="en">
                {t[k]}
              </a>
            ))}
          </nav>
        </div>
        <small className="wrap">
          FormSprout is an independent tool. Google does not sponsor or endorse it.
        </small>
      </footer>
    </div>
  );
}
