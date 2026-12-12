// Importing globals.css is what pulls the Tailwind theme into Next's CSS
// pipeline (compiled, hashed, and linked into the document head). PageRenderer
// owns <html>/<head>, but Next 16 hoists imported stylesheets into the
// rendered head via React's stylesheet precedence, so the link lands beside
// the site's recipe sheet.
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/nunito-sans";
import "@fontsource/kalam/700.css";
import "./globals.css";

export const metadata = {
  title: "FormSprout",
  description: "Convert images and PDFs to Google Forms",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
