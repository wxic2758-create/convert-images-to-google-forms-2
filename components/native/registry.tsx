import type { ComponentType } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

import { QuizGuide } from "./QuizGuide";
import { HomePage } from "./HomePage";
import { PricingPage } from "./PricingPage";
import { AboutPage } from "./AboutPage";
import { ContactPage } from "./ContactPage";
import { PrivacyPage, TermsPage } from "./LegalPage";

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/worksheet-to-google-forms-quiz/": QuizGuide,
  "/pricing/": PricingPage,
  "/about/": AboutPage,
  "/contact/": ContactPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
};
