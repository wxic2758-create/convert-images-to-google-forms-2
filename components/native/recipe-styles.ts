// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = `:root{
  --background:#fffcf6;
  --surface:#ffffff;
  --surface-tint:#f8f6ff;
  --text:#25223a;
  --text-muted:#645f75;
  --accent:#7045ea;
  --accent-hover:#5930ca;
  --accent-active:#4d27b7;
  --secondary:#f1ecff;
  --border:#e6e1ef;
  --border-strong:#ccc5da;
  --danger:#9E2A2B;
  --danger-bg:#FDF2F2;
  --success:#0F5E48;
  --success-bg:#EDF9F5;
  --gutter:clamp(16px,4vw,64px);
  --seam:clamp(40px,6vw,72px);
  --display:clamp(34px,5vw,64px);
  --sub:clamp(24px,3vw,34px);
  --body:18px;
  --small:16px;
  color:var(--text);
  background:var(--background);
  font:16px/1.55 'DM Sans Variable',Arial,sans-serif;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;min-height:100vh;background:var(--background);color:var(--text);overflow-x:clip}
.container{width:min(1184px,calc(100% - 2 * var(--gutter)));margin-inline:auto}
h1,h2,h3,h4{font-family:'Nunito Sans Variable',Arial,sans-serif;text-wrap:balance;line-height:1.1;margin-top:0;color:var(--text);font-weight:850}
h1{font-size:var(--display);letter-spacing:-.04em;margin-bottom:16px}
h2{font-size:var(--sub);letter-spacing:-.02em;margin-bottom:14px}
h3{font-size:21px;margin-bottom:8px}
p,li{max-width:74ch;text-wrap:pretty}
p{margin:0 0 14px}
a{color:var(--accent);text-underline-offset:.2em;font-weight:600}
a:hover{color:var(--accent-hover)}
button,input,textarea,select{font:inherit;color:inherit}
button,.button{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:1.5px solid var(--accent);border-radius:12px;background:var(--accent);color:#fff;font-weight:650;min-height:46px;padding:10px 22px;cursor:pointer;text-decoration:none;line-height:1.2;transition:background-color .15s ease,transform .1s ease,border-color .15s ease}
button:hover,.button:hover{background:var(--accent-hover);border-color:var(--accent-hover);color:#fff}
button:active,.button:active{background:var(--accent-active);transform:translateY(1px)}
.secondary,button.secondary,.button.secondary{background:#fff;color:var(--accent);border-color:var(--accent)}
.secondary:hover,button.secondary:hover,.button.secondary:hover{background:var(--secondary);color:var(--text)}
.ghost-btn{background:transparent;color:var(--accent);border-color:var(--border-strong);min-height:38px;padding:6px 14px;font-size:15px}
.ghost-btn:hover{background:var(--secondary);color:var(--text);border-color:var(--accent)}
.danger-btn{background:#fff;color:var(--danger);border-color:var(--danger);min-height:38px;padding:6px 12px;font-size:15px}
.danger-btn:hover{background:var(--danger-bg);color:var(--danger);border-color:var(--danger)}
button:disabled,[aria-disabled=true]{opacity:.5;cursor:not-allowed;transform:none}
.drop{border:2px dashed #477077;border-radius:12px;background:var(--surface-tint);transition:background-color .15s ease,border-color .15s ease}
.drop.is-over{background:var(--secondary);border:3px solid var(--accent)}
input:not([type=file]):not([type=checkbox]):not([type=radio]),textarea,select{background:#fff;border:1px solid var(--border-strong);border-radius:9px;min-height:44px;max-width:100%;width:100%;padding:8px 12px;color:var(--text)}
input:hover,textarea:hover,select:hover{border-color:var(--accent);background:#fbfaff}
select{padding-right:34px}
input[type=range],input[type=checkbox],input[type=radio]{accent-color:var(--accent)}
:focus-visible{outline:3px solid #25223a;outline-offset:3px}

/* Skip link */
.skip-link{position:absolute;left:-9999px;top:8px;background:var(--accent);color:#fff;padding:10px 18px;border-radius:8px;z-index:100;text-decoration:none}
.skip-link:focus{left:16px}

/* Page layout rhythm */
.page-main{padding-block:clamp(28px,4vw,52px) clamp(48px,6vw,84px);display:flex;flex-direction:column;gap:var(--seam)}
.hero-block{display:flex;flex-direction:column;gap:14px;max-width:860px}
.hero-lede{font-size:clamp(18px,2vw,21px);color:#58566d;max-width:66ch;margin:0}
.cta-row{display:flex;flex-wrap:wrap;gap:12px;margin-top:6px}
.surface-card{background:var(--surface);border-radius:16px;padding:clamp(20px,3vw,40px);box-shadow:0 8px 28px rgba(16,42,48,0.08);border:1px solid rgba(16,42,48,0.08)}
.status-banner{padding:12px 16px;border-radius:8px;font-size:16px;margin-bottom:16px;border:1px solid var(--border);background:var(--surface-tint);color:var(--text)}
.status-banner.error{background:var(--danger-bg);border-color:#E8B4B4;color:var(--danger)}
.status-banner.success{background:var(--success-bg);border-color:#A5D8C7;color:var(--success)}
.more-options-panel{margin-top:16px;padding:18px;border-radius:12px;background:var(--surface-tint);border:1px solid var(--border);display:flex;flex-direction:column;gap:12px}
.field-label{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:16px}
.field-hint{font-weight:400;font-size:14px;color:var(--text-muted)}

/* Sections, grids, steps, prose, media, FAQ */
.section-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.section-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
.split-7-5{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:28px;align-items:start}
.step-card{background:var(--surface);border-radius:14px;padding:22px;border:1px solid rgba(16,42,48,0.08);box-shadow:0 4px 16px rgba(16,42,48,0.05)}
.step-badge{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:999px;background:var(--accent);color:#fff;font-family:'Nunito Sans Variable',Arial,sans-serif;font-weight:700;font-size:16px;margin-bottom:12px}
.sub-item-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin-top:18px}
.sub-item{background:var(--surface-tint);border:1px solid var(--border);border-radius:12px;padding:18px}
.media-figure{margin:0;background:var(--surface);border-radius:16px;overflow:hidden;border:1px solid rgba(16,42,48,0.08);box-shadow:0 8px 24px rgba(16,42,48,0.08)}
.media-figure img{display:block;width:100%;height:auto;object-fit:cover;max-height:420px}
.media-caption{padding:10px 14px;font-size:14px;color:var(--text-muted);background:#fff}

/* Pricing cards & responsive comparison table */
.plan-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;margin-top:18px}
.plan-card{background:var(--surface);border:2px solid var(--border);border-radius:14px;padding:24px;display:flex;flex-direction:column;justify-content:space-between;gap:16px}
.plan-card.is-featured{border-color:var(--accent);box-shadow:0 10px 28px rgba(6,84,103,0.14)}
.plan-pill{display:inline-block;align-self:flex-start;padding:3px 10px;border-radius:999px;background:var(--secondary);color:var(--accent);font-size:13px;font-weight:700;letter-spacing:.02em;text-transform:uppercase;margin-bottom:8px}
.plan-card.is-featured .plan-pill{background:var(--accent);color:#fff}
.comparison-desktop{width:100%;border-collapse:collapse;margin-top:16px}
.comparison-desktop th,.comparison-desktop td{padding:14px 16px;text-align:left;border-bottom:1px solid var(--secondary);vertical-align:middle}
.comparison-desktop thead th{font-family:'Nunito Sans Variable',Arial,sans-serif;font-size:16px;background:var(--surface-tint);color:var(--text);border-bottom:2px solid var(--border)}
.feature-cell{display:flex;align-items:center;gap:10px;font-weight:600}
.entity-icon{width:24px;height:24px;flex-shrink:0}
.comparison-mobile{display:none;flex-direction:column;gap:14px;margin-top:16px}
.comparison-mobile-card{background:var(--surface-tint);border:1px solid var(--border);border-radius:12px;padding:16px}
.comparison-mobile-dl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0 0}
.comparison-mobile-dl dt{font-size:13px;font-weight:700;color:var(--text-muted);text-transform:uppercase}
.comparison-mobile-dl dd{margin:4px 0 0;font-weight:650;font-size:16px}

/* FAQ */
.faq-list{display:flex;flex-direction:column;gap:12px;margin-top:14px}
.faq-item{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px 20px}
.faq-item summary{cursor:pointer;font-family:'Nunito Sans Variable',Arial,sans-serif;font-weight:700;font-size:19px;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px}
.faq-item summary::-webkit-details-marker{display:none}
.faq-item summary::after{content:"+";font-size:22px;color:var(--accent);flex-shrink:0}
.faq-item[open] summary::after{content:"−"}
.faq-answer{margin:12px 0 0;color:var(--text)}

/* Legal & Contact */
.toc-nav{display:flex;flex-wrap:wrap;gap:8px}
.toc-link{display:inline-block;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,0.75);border:1px solid var(--border);text-decoration:none;font-size:15px;color:var(--accent)}
.toc-link:hover{background:#fff;border-color:var(--accent)}
.legal-stack{display:flex;flex-direction:column;gap:20px}
.contact-form{display:flex;flex-direction:column;gap:16px;margin-top:16px}
.cta-band{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;background:var(--accent);color:#fff;border-radius:16px;padding:clamp(22px,3vw,36px)}
.cta-band h2,.cta-band p{color:#fff;margin-bottom:0}
.cta-band a.button{background:#fff;color:var(--accent);border-color:#fff}
.cta-band a.button:hover{background:var(--secondary);color:var(--text)}

@keyframes arrive{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@media(max-width:900px){
  .review-grid,.split-7-5,.section-grid-3,.section-grid-2{grid-template-columns:1fr}
  .photo-pane{position:static}
  .footer-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:720px){
  .comparison-desktop{display:none}
  .comparison-mobile{display:flex}
  .footer-grid{grid-template-columns:1fr}
}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}`;
