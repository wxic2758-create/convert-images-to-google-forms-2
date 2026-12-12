import { TeacherCard } from "./TeacherCard";
import { useState } from "react";
import { Check, Copy, Download, ExternalLink, Heart, Link2, Share2, Sprout } from "lucide-react";
import { formatCSV, formatPlainTextDraft, generateGoogleAppsScript } from "./worksheet-parser";
import { templateURL, type Draft } from "./drafts";
import t from "@/content/ui/en.json";

function download(filename: string, text: string) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(
    new Blob([text], {
      type: filename.endsWith(".csv") ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8",
    }),
  );
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 2000);
}

export function ExportDraft({ draft }: { draft: Draft }) {
  const { title, questions } = draft;
  const script = generateGoogleAppsScript(title, questions);
  const filename = title.replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 60) || "FormSprout";
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState("");
  const [showShare, setShare] = useState(false);
  async function copy(value: string, label: string) {
    setManual("");
    try {
      await navigator.clipboard.writeText(value);
      setNotice(label + " copied!");
    } catch {
      setNotice(t.blocked);
      setManual(value);
    }
  }
  async function recommend() {
    const url = location.origin + "/?via=teacher#examples";
    if (navigator.share) {
      try {
        await navigator.share({ title: "FormSprout", text: t.message, url });
        return;
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
      }
    }
    await copy(t.message + " " + url, "Invitation");
  }
  return (
    <div data-tool-output="" className="result">
      <div className="win">
        <Sprout />
        <strong>
          {questions.length} {questions.length === 1 ? "question" : "questions"} ready to go
        </strong>
        <span>One less thing to type up for class.</span>
      </div>
      <h3>Create your Google Form</h3>
      <ol>
        <li>Copy the script and open a new Apps Script project.</li>
        <li>
          Replace all the starter code. Save, run <code>createWorksheetForm</code> and review the permissions.
        </li>
        <li>Open the edit link in the execution log. Your form stays unpublished until you publish it.</li>
      </ol>
      <div className="row">
        <button onClick={() => copy(script, "Script")}>
          <Copy />
          {t.copy}
        </button>
        <a
          className="button secondary"
          href="https://script.google.com/home/projects/create"
          target="_blank"
          rel="noreferrer"
        >
          {t.open}
          <ExternalLink />
        </a>
      </div>
      <details className="inspect">
        <summary>Inspect script</summary>
        <pre dir="ltr">{script}</pre>
      </details>
      <div className="row file-actions">
        <button className="text-button" onClick={() => download(filename + ".gs", script)}>
          <Download />
          Script (.gs)
        </button>
        <button
          className="text-button"
          title="Teacher copy with answer keys"
          onClick={() => download(filename + ".csv", formatCSV(questions))}
        >
          <Download />
          CSV
        </button>
        <button className="text-button" onClick={() => copy(formatPlainTextDraft(title, questions), "Text")}>
          <Copy />
          {t.plain}
        </button>
      </div>
      {questions.some((q) => q.correct !== undefined) && (
        <p className="keys-note">The script and CSV include your answer key.</p>
      )}
      <div className="spread">
        <h3>Pass it on to another teacher</h3>
        <div className="row">
          <button
            className="secondary"
            aria-expanded={showShare}
            onClick={() => {
              setShare(!showShare);
              setNotice("");
              setManual("");
            }}
          >
            <Share2 />
            {t.share}
          </button>
          <button className="text-button" onClick={recommend}>
            <Heart />
            {typeof navigator.share === "function" ? "Recommend FormSprout" : "Copy invite"}
          </button>
        </div>
        {showShare && (
          <div className="consent">
            <p>{t.notice} A shared link can’t be revoked.</p>
            <button
              onClick={() => {
                const url = templateURL(draft);
                if (url) void copy(url, "Template link");
                else setNotice(t.long);
              }}
            >
              <Link2 />
              {t.link}
            </button>
          </div>
        )}
        <TeacherCard count={questions.length} />
      </div>
      <div role="status" className="feedback">
        {notice && (
          <>
            <Check size={16} />
            {notice}
          </>
        )}
      </div>
      {manual && (
        <textarea aria-label={t.blocked} readOnly value={manual} onFocus={(e) => e.currentTarget.select()} />
      )}
    </div>
  );
}
