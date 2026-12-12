"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Eye,
  FileText,
  Gift,
  Languages,
  LockKeyhole,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserRoundCheck,
  X,
  ZoomIn,
} from "lucide-react";
import languages from "@/lib/languages.json";
import type { Language } from "@/lib/worksheet";
import t from "@/content/ui/en.json";
import { parseWorksheetText } from "./worksheet-parser";
import { QuestionEditor } from "./QuestionEditor";
import { StudentPreview } from "./StudentPreview";
import { ExportDraft } from "./ExportDraft";
import { readLibrary, readTemplate, valid, writeLibrary, type Draft, type SavedDraft } from "./drafts";

const examples = {
  science:
    "1. Which planet is red?\nA. Earth\nB. Mars\nC. Venus\n\n2. What is a star?\n\n3. What keeps the Moon in orbit around Earth?\nA. Gravity\nB. Wind\nC. Light",
  math: "1. What is 6 × 7?\nA. 36\nB. 42\nC. 48\n\n2. Solve for x: 3x + 4 = 19\n\n3. Which numbers are prime?\n☐ 2\n☐ 6\n☐ 7\n\n4. Find the area of a 4 cm by 5 cm rectangle.",
  exit: "1. What is one thing you learned today?\n\n2. What would you like to practice next?\n\n3. How confident do you feel about today’s topic?\nA. Ready to explain it\nB. Getting there\nC. I could use some help",
};
type Modal = "preview" | "page" | "drafts" | "paste" | "export" | "zoom";
type Source = { image?: string; text: string; page?: number; pages?: number };
type Props = { title: string; intro: string };

function Illustration({ paper = false }: { paper?: boolean }) {
  return (
    <div className={paper ? "art paper" : "art form"} aria-hidden="true">
      <img src={paper ? "/art/paper.svg" : "/art/form.svg"} width="282" height="310" alt="" />
      <div>{paper ? t.before : "Your Google Form"}</div>
      <svg
        viewBox="0 0 90 62"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 52C38 61 58 19 39 24S40 76 85 7M68 11L86 5 87 23" />
      </svg>
    </div>
  );
}

export function WorksheetReviewTool({ title, intro }: Props) {
  const [docLang, setDocLang] = useState<Language>("en");
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [book, setBook] = useState<{ pages: number; choose: (n: number) => void }>();
  const [shared, setShared] = useState(false);
  const [savedID, setSavedID] = useState("");
  const [dirty, setDirty] = useState(false);
  const [source, setSource] = useState<Source>();
  const [input, setInput] = useState("");
  const [modal, setModal] = useState<Modal>();
  const [library, setLibrary] = useState<SavedDraft[]>([]);
  const [libraryError, setLibraryError] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const job = useRef<AbortController | null>(null);
  const tool = useRef<HTMLElement>(null);

  const canLeave = () => !dirty || window.confirm(t.replace);
  const jump = () =>
    requestAnimationFrame(() => tool.current?.scrollIntoView({ block: "start", behavior: "instant" }));
  function stop() {
    job.current?.abort();
    job.current = null;
    setProgress(null);
  }
  function open(d: Draft | null, original?: Source, id = "") {
    stop();
    setInput("");
    setDraft(d);
    setShared(false);
    setSavedID(id);
    setDirty(false);
    setSource(original);
    setModal(undefined);
    setError("");
    jump();
  }
  function parse(text: string, name: string, image?: string, pages?: number, page = 1) {
    const questions = parseWorksheetText(text);
    if (!questions.length) {
      setError(t.failed);
      return;
    }
    open({ title: name, questions }, { image, text, pages, page });
  }
  useEffect(
    () => () => {
      if (source?.image) URL.revokeObjectURL(source.image);
    },
    [source?.image],
  );
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    function readHash() {
      const hash = location.hash;
      if (hash === "#science-quiz") {
        history.replaceState(history.state, "", location.pathname + location.search);
        if (canLeave()) parse(examples.science, t.science);
        return;
      }
      if (hash !== "#drafts" && !hash.startsWith("#template=")) return;
      history.replaceState(history.state, "", location.pathname + location.search);
      if (hash === "#drafts") {
        setLibraryError(false);
        try {
          setLibrary(readLibrary());
        } catch {
          setLibraryError(true);
        }
        stop();
        setModal("drafts");
      } else if (canLeave()) {
        try {
          open(readTemplate(hash.slice(10)));
          setShared(true);
        } catch {
          setError(t.badLink);
        }
      }
    }
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, [dirty]);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [modal]);

  async function scan(f: File) {
    if (job.current) return;
    setError("");
    if (
      !f.size ||
      f.size > 20 * 1024 * 1024 ||
      !(
        /^(image\/(jpeg|png|webp|gif|bmp|avif)|application\/pdf)$/.test(f.type) ||
        /\.(png|jpe?g|webp|gif|bmp|avif|pdf)$/i.test(f.name)
      )
    ) {
      setError(t.invalid);
      return;
    }
    const controller = new AbortController();
    job.current = controller;
    setProgress(0);
    try {
      const { readPage } = await import("./read-page");
      let number = 1;
      const page = await readPage(f, docLang, setProgress, controller.signal, (pages) => {
        return new Promise<number>((resolve, reject) => {
          controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true });
          setBook({
            pages,
            choose(n) {
              number = n;
              setModal(undefined);
              setBook(undefined);
              resolve(n);
            },
          });
          setModal("page");
        });
      });
      if (controller.signal.aborted) {
        URL.revokeObjectURL(page.image);
        return;
      }
      parse(
        page.text,
        f.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ") || "Worksheet",
        page.image,
        page.pages,
        number,
      );
    } catch {
      if (!controller.signal.aborted) setError(t.failed);
    } finally {
      if (job.current === controller) stop();
    }
  }
  useEffect(() => {
    if (draft || modal || progress !== null) return;
    function paste(e: ClipboardEvent) {
      const f = e.clipboardData?.files[0];
      const text = e.clipboardData?.getData("text/plain");
      if (f) void scan(f);
      else if (text) {
        setInput(text);
        setModal("paste");
      }
    }
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [draft, modal, progress, docLang]);

  function save() {
    if (!draft) return;
    try {
      const id = savedID || crypto.randomUUID();
      writeLibrary([{ ...draft, updated: Date.now(), id }, ...readLibrary().filter((d) => d.id !== id)]);
      setSavedID(id);
      setDirty(false);
      setError("");
    } catch {
      setError(t.error);
    }
  }
  function edit(patch: Partial<Draft>) {
    if (draft) setDraft({ ...draft, ...patch });
    setDirty(true);
    setError("");
  }
  function dismiss() {
    if (modal === "page") {
      stop();
      setBook(undefined);
    }
    setModal(undefined);
  }
  function review(next: "preview" | "export") {
    if (draft && draft.questions.length > 300) {
      setError("Google Forms supports up to 300 questions. Split this draft into smaller sets.");
      jump();
      return;
    }
    if (!draft || !valid(draft)) {
      setError(t.fix);
      jump();
      return;
    }
    setModal(next);
  }
  const [start, end] = title.split("Google Forms");
  const busy = progress !== null;
  return (
    <section
      id="tool"
      ref={tool}
      data-capability="worksheet-review"
      data-state={
        error
          ? error === t.failed
            ? "runtime_error"
            : "validation_error"
          : busy
            ? "processing"
            : modal === "export"
              ? "success"
              : draft
                ? "selected_or_uploaded"
                : "empty"
      }
    >
      {!draft ? (
        <>
          <div className="heading">
            <h1>
              {start}
              <span>
                Google Forms
                <svg viewBox="0 0 360 20" preserveAspectRatio="none" aria-hidden="true">
                  <path
                    fill="#ffcf4c"
                    d="M2 14C67 1 245-6 352 9Q367 14 350 15C253 7 125 10 4 20Q-3 20 2 14Z"
                  />
                </svg>
              </span>
              {end}
            </h1>
            <p>{intro}</p>
          </div>
          <div className="stage">
            <Illustration paper />
            <div
              className={"upload-box" + (drag ? " over" : "")}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                const f = e.dataTransfer.files[0];
                if (f) void scan(f);
              }}
            >
              <div
                className="dropzone"
                onClick={(e) => {
                  if (!busy && !(e.target as Element).closest("button,label,input")) file.current?.click();
                }}
              >
                <img className="folder" src="/art/folder.svg" width="148" height="104" alt="" />
                {busy ? (
                  <div className="loading" role="status">
                    <h2>{t.scan}</h2>
                    <progress max={1} value={progress} aria-label={t.scan} />
                    <button className="text-button" onClick={stop}>
                      {t.cancel}
                    </button>
                  </div>
                ) : (
                  <>
                    <label className="document-lang" title={t.ocr}>
                      <Languages size={16} />
                      {languages[docLang][0]}
                      <ChevronDown size={14} />
                      <select
                        aria-label={t.ocr}
                        value={docLang}
                        onChange={(e) => setDocLang(e.target.value as Language)}
                      >
                        {Object.entries(languages).map(([id, [label]]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <h2>{drag ? "Release to scan" : t.drop}</h2>
                    <p>{t.formats}</p>
                    <div className="file-buttons">
                      <input
                        type="file"
                        ref={file}
                        accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,application/pdf"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (f) void scan(f);
                        }}
                      />
                      <button onClick={() => file.current?.click()}>
                        <Upload />
                        {t.upload}
                      </button>
                      <button
                        className="secondary"
                        onClick={() => {
                          setInput("");
                          setModal("paste");
                        }}
                      >
                        <ClipboardPaste />
                        {t.paste}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
            <Illustration />
          </div>
          <div className="trust">
            <span>
              <ShieldCheck />
              {t.private}
            </span>
            <span>
              <UserRoundCheck />
              {t.account}
            </span>
            <span>
              <Gift />
              {t.free}
            </span>
          </div>
          {error && (
            <div role="alert" className="warning">
              {error}
            </div>
          )}
        </>
      ) : (
        <div className="workspace wrap">
          <div className="workspace-head row">
            <h1>{t.review}</h1>
            <button
              className="text-button"
              onClick={() => {
                if (canLeave()) open(null);
              }}
            >
              <RotateCcw />
              {t.start}
            </button>
            <div className="row actions">
              <button className="text-button show-preview" onClick={() => review("preview")}>
                <Eye />
                Preview
              </button>
              <button className="secondary" onClick={save} title="Saved only in this browser">
                {savedID && !dirty ? (
                  <>
                    <Check />
                    Saved locally
                  </>
                ) : (
                  <>
                    <Save />
                    {t.save}
                  </>
                )}
              </button>
              <button onClick={() => review("export")}>
                {t.export}
                <ArrowRight />
              </button>
            </div>
          </div>
          {error && (
            <div role="alert" className="warning">
              {error}
            </div>
          )}
          {shared && (
            <div className="shared-banner">
              <strong>A template for your class</strong> This is your own editable copy. Add an answer key and
              save it for later.
            </div>
          )}
          <div className={"workspace-grid" + (!source ? " solo" : "")}>
            {source && (
              <aside>
                <div className="row">
                  <FileText size={19} />
                  <strong>{t.source}</strong>
                  {source.image && (
                    <button className="icon" aria-label="Zoom in" onClick={() => setModal("zoom")}>
                      <ZoomIn />
                    </button>
                  )}
                </div>
                {(source.pages || 0) > 1 && (
                  <p className="page-note">
                    Page {source.page} of {source.pages}
                  </p>
                )}
                {source.image ? (
                  <img src={source.image} alt={t.source} onClick={() => setModal("zoom")} />
                ) : (
                  <pre dir="auto">{source.text}</pre>
                )}
                <button
                  className="text-button"
                  onClick={() => {
                    setInput(source.text);
                    setModal("paste");
                  }}
                >
                  <ClipboardPaste />
                  Edit source text
                </button>
              </aside>
            )}
            <div className="editor">
              <label>
                {t.formTitle}
                <input dir="auto" value={draft.title} onChange={(e) => edit({ title: e.target.value })} />
              </label>
              <strong>
                {t.questions} · {draft.questions.length}
              </strong>
              <QuestionEditor
                t={t}
                questions={draft.questions}
                onChange={(questions) => edit({ questions })}
              />
            </div>
          </div>
        </div>
      )}
      <div id="examples">
        <h2>{draft ? t.examples : t.try}</h2>
        <div className="samples">
          {(Object.keys(examples) as (keyof typeof examples)[]).map((k) => (
            <button
              key={k}
              disabled={busy}
              className={"sample " + k}
              onClick={() => {
                if (canLeave()) parse(examples[k], t[k]);
              }}
            >
              <img src={"/art/subject-" + k + ".svg"} width="46" height="46" alt="" />
              <span>
                {t[k]}
                <small>{k === "math" ? 4 : 3} questions</small>
              </span>
              <ArrowRight />
            </button>
          ))}
        </div>
      </div>
      <dialog ref={dialog} aria-labelledby="dialog-title" className={modal} onCancel={dismiss}>
        <div className="row dialog-head">
          <h2 id="dialog-title">
            {modal === "page"
              ? "Choose a PDF page"
              : modal === "preview"
                ? "Student preview"
                : modal === "paste"
                  ? t.text
                  : modal === "drafts"
                    ? t.drafts
                    : modal === "zoom"
                      ? t.source
                      : t.ready}
          </h2>
          <button className="icon" aria-label={t.close} onClick={dismiss}>
            <X />
          </button>
        </div>
        {modal === "preview" && draft && <StudentPreview draft={draft} />}
        {modal === "page" && book && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              book.choose(Number(new FormData(e.currentTarget).get("page")));
            }}
          >
            <p>This PDF has {book.pages} pages. Choose one to turn into a form.</p>
            <label>
              PDF page number
              <input autoFocus name="page" type="number" min="1" max={book.pages} defaultValue="1" required />
            </label>
            <button>
              Read page
              <ArrowRight />
            </button>
          </form>
        )}
        {modal === "zoom" && <img src={source?.image} alt={t.source} />}
        {modal === "paste" && (
          <>
            <p>Number each question and label choices A, B, C. You can edit everything next.</p>
            <textarea
              data-worksheet-text=""
              autoFocus
              dir="auto"
              aria-label={t.text}
              placeholder={examples.science}
              rows={9}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              disabled={!input.trim()}
              onClick={() => {
                if (!canLeave()) return;
                const original = source;
                parse(input, draft?.title || "Worksheet", original?.image, original?.pages, original?.page);
                setDirty(true);
              }}
            >
              {t.build}
              <ArrowRight />
            </button>
          </>
        )}
        {modal === "export" && draft && <ExportDraft draft={draft} />}
        {modal === "drafts" && (
          <>
            <p>
              <LockKeyhole size={15} />{" "}
              {library.length ? "Saved in this browser only. Source files are excluded." : t.empty}
            </p>
            {libraryError && <p role="alert">{t.error}</p>}
            {library.map((d) => (
              <div className="row existing" key={d.id}>
                <button
                  className="text-button"
                  onClick={() => {
                    if (canLeave()) open({ title: d.title, questions: d.questions }, undefined, d.id);
                  }}
                >
                  {d.title || "Untitled"}
                  <small>{new Date(d.updated).toLocaleString("en")}</small>
                </button>
                <button
                  className="icon"
                  title="Duplicate draft"
                  aria-label={"Duplicate " + d.title}
                  onClick={() => {
                    if (!canLeave()) return;
                    open({ title: (d.title || "Untitled") + " (copy)", questions: d.questions });
                    setDirty(true);
                  }}
                >
                  <Copy />
                </button>
                <button
                  className="icon remove"
                  aria-label={"Delete " + d.title}
                  onClick={() => {
                    if (!confirm("Delete this saved draft?")) return;
                    try {
                      const next = readLibrary().filter((item) => item.id !== d.id);
                      writeLibrary(next);
                      setLibrary(next);
                      if (savedID === d.id) {
                        setSavedID("");
                        setDirty(true);
                      }
                    } catch {
                      setLibraryError(true);
                    }
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </>
        )}
      </dialog>
    </section>
  );
}
