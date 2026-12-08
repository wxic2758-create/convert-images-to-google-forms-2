"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  formatPlainTextDraft,
  generateGoogleAppsScript,
  nextQuestionId,
  parseWorksheetText,
  type DraftQuestion,
  type QuestionType,
} from "./worksheet-parser";

type ToolState =
  | "empty"
  | "selected_or_uploaded"
  | "processing"
  | "success"
  | "validation_error"
  | "runtime_error";

type ConfirmedOutput = {
  title: string;
  filename: string;
  script: string;
  questions: DraftQuestion[];
  confirmedAt: string;
};

type WorksheetReviewToolProps = {
  title?: string;
  privacyNote?: string;
};

const MAX_PHOTO_BYTES = 20 * 1024 * 1024;
const ALLOWED_IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;

function deriveFormTitle(fileName: string | null): string {
  if (!fileName) return "Converted Worksheet";
  const cleaned = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || /^blank$/i.test(cleaned)) return "Converted Worksheet";
  return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
}

function triggerFileDownload(filename: string, content: string, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function inspectImageForTextLikelihood(url: string): Promise<{ width: number; height: number; appearsBlank: boolean }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width || 0;
      const height = img.naturalHeight || img.height || 0;
      if (width < 32 || height < 32) {
        resolve({ width, height, appearsBlank: true });
        return;
      }
      try {
        const sampleW = Math.min(width, 96);
        const sampleH = Math.min(height, 96);
        const canvas = document.createElement("canvas");
        canvas.width = sampleW;
        canvas.height = sampleH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ width, height, appearsBlank: false });
          return;
        }
        ctx.drawImage(img, 0, 0, sampleW, sampleH);
        const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
        let minLum = 255;
        let maxLum = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 10) continue;
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (lum < minLum) minLum = lum;
          if (lum > maxLum) maxLum = lum;
        }
        resolve({ width, height, appearsBlank: maxLum - minLum < 12 });
      } catch {
        resolve({ width, height, appearsBlank: false });
      }
    };
    img.onerror = () => reject(new Error("unreadable_image"));
    img.src = url;
  });
}

export function WorksheetReviewTool({
  title = "Convert my worksheet",
  privacyNote = "The photo stays on this device. Only confirmed questions are sent to Google after authorization.",
}: WorksheetReviewToolProps) {
  const fileInputId = useId();
  const textAreaId = useId();
  const titleInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  const [toolState, setToolState] = useState<ToolState>("empty");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);

  const [photoName, setPhotoName] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoDimensions, setPhotoDimensions] = useState<{ width: number; height: number } | null>(null);

  const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);
  const [formTitle, setFormTitle] = useState("Converted Worksheet");
  const [worksheetText, setWorksheetText] = useState("");
  const [questions, setQuestions] = useState<DraftQuestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const [confirmedOutput, setConfirmedOutput] = useState<ConfirmedOutput | null>(null);
  const [copyNotice, setCopyNotice] = useState<string>("");

  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
      }
    };
  }, []);

  async function processPhotoFile(file: File) {
    setConfirmedOutput(null);
    setCopyNotice("");

    const isImageType = file.type.startsWith("image/") || ALLOWED_IMAGE_EXT.test(file.name);
    if (!isImageType) {
      setToolState("validation_error");
      setStatusMessage("Please choose an image file (PNG, JPG, WebP, or GIF) of a printed worksheet.");
      return;
    }
    if (file.size === 0) {
      setToolState("validation_error");
      setStatusMessage("That file is empty. Choose a readable photo of a printed worksheet.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setToolState("validation_error");
      setStatusMessage("This photo is larger than 20 MB. Please choose a smaller image.");
      return;
    }

    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }

    const nextUrl = URL.createObjectURL(file);
    activeUrlRef.current = nextUrl;
    setPhotoUrl(nextUrl);
    setPhotoName(file.name);
    setFormTitle(deriveFormTitle(file.name));
    setToolState("processing");
    setStatusMessage("Reading worksheet photo on your device…");

    try {
      const info = await inspectImageForTextLikelihood(nextUrl);
      setPhotoDimensions({ width: info.width, height: info.height });

      if (info.appearsBlank) {
        setToolState("selected_or_uploaded");
        setStatusMessage(
          "No readable printed lines were detected in this image. Open More options to paste or type worksheet text, or add questions manually."
        );
        return;
      }

      // Run client-side OCR in browser for genuine worksheet photos
      const tesseract = await import("tesseract.js");
      const result = await tesseract.recognize(nextUrl, "eng");
      const extracted = (result?.data?.text ?? "").trim();

      if (!extracted) {
        setToolState("selected_or_uploaded");
        setStatusMessage(
          "No readable text was recognized from this photo. Open More options to enter or edit the worksheet text directly."
        );
        return;
      }

      setWorksheetText(extracted);
      const parsed = parseWorksheetText(extracted);
      if (parsed.length > 0) {
        setQuestions(parsed);
        setActiveIndex(0);
        setToolState("selected_or_uploaded");
        setStatusMessage(
          `Found ${parsed.length} draft ${parsed.length === 1 ? "question" : "questions"} on your device. Review each prompt against the photo before confirming.`
        );
      } else {
        setToolState("selected_or_uploaded");
        setStatusMessage(
          "Text was read, but no numbered questions were separated. Open More options to review the worksheet text and replace the draft."
        );
      }
    } catch {
      setToolState("runtime_error");
      setStatusMessage(
        "On-device text reading could not finish for this photo. Open More options to paste or type the worksheet text and build your draft."
      );
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void processPhotoFile(file);
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processPhotoFile(file);
    }
  }

  function handleReplaceDraftFromText() {
    setConfirmedOutput(null);
    setCopyNotice("");
    const parsed = parseWorksheetText(worksheetText);
    if (parsed.length === 0) {
      setToolState("validation_error");
      setStatusMessage("Enter at least one numbered question in Worksheet text before replacing the draft.");
      return;
    }
    setQuestions(parsed);
    setActiveIndex(0);
    setToolState("selected_or_uploaded");
    setStatusMessage(
      `Draft updated with ${parsed.length} ${parsed.length === 1 ? "question" : "questions"}. Review and edit below, then confirm to download the Google Forms creation script.`
    );
  }

  function updateQuestion(index: number, patch: Partial<DraftQuestion>) {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== index) return q;
        const next = { ...q, ...patch };
        if (patch.type === "multiple_choice" && next.choices.length === 0) {
          next.choices = ["Option 1", "Option 2"];
        }
        return next;
      })
    );
    setActiveIndex(index);
  }

  function updateChoice(qIndex: number, cIndex: number, value: string) {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIndex) return q;
        const choices = [...q.choices];
        choices[cIndex] = value;
        return { ...q, choices };
      })
    );
    setActiveIndex(qIndex);
  }

  function addChoice(qIndex: number) {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIndex) return q;
        return { ...q, type: "multiple_choice", choices: [...q.choices, `Option ${q.choices.length + 1}`] };
      })
    );
    setActiveIndex(qIndex);
  }

  function removeChoice(qIndex: number, cIndex: number) {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIndex) return q;
        const choices = q.choices.filter((_, i) => i !== cIndex);
        return { ...q, choices, type: choices.length === 0 ? "short_answer" : q.type };
      })
    );
    setActiveIndex(qIndex);
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setActiveIndex(target);
  }

  function removeQuestion(index: number) {
    setQuestions((prev) => {
      const next = prev.filter((_, i) => i !== index);
      setActiveIndex((cur) => Math.max(0, Math.min(cur, next.length - 1)));
      return next;
    });
  }

  function addBlankQuestion() {
    const nextItem: DraftQuestion = {
      id: nextQuestionId(),
      prompt: "",
      type: "short_answer",
      choices: [],
      required: false,
    };
    setQuestions((prev) => {
      const updated = [...prev, nextItem];
      setActiveIndex(updated.length - 1);
      return updated;
    });
    if (toolState === "empty") setToolState("selected_or_uploaded");
  }

  function handleConfirmAndDownload() {
    const cleaned = questions
      .map((q) => ({
        ...q,
        prompt: q.prompt.trim(),
        choices: q.choices.map((c) => c.trim()).filter(Boolean),
      }))
      .filter((q) => q.prompt.length > 0);

    if (cleaned.length === 0) {
      setToolState("validation_error");
      setStatusMessage("Add or parse at least one question with prompt text before confirming the draft.");
      return;
    }

    const safeSlug = (formTitle.trim() || "worksheet-form")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "worksheet-form";
    const filename = `${safeSlug}-google-form.gs`;
    const script = generateGoogleAppsScript(formTitle, cleaned);

    triggerFileDownload(filename, script, "text/plain;charset=utf-8");

    setConfirmedOutput({
      title: formTitle.trim() || "Converted Worksheet",
      filename,
      script,
      questions: cleaned,
      confirmedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
    setToolState("success");
    setStatusMessage(
      `Draft confirmed with ${cleaned.length} ${cleaned.length === 1 ? "question" : "questions"}. Downloaded ${filename} to create your unpublished Google Form.`
    );
  }

  function handleReset() {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setPhotoUrl(null);
    setPhotoName(null);
    setPhotoDimensions(null);
    setFormTitle("Converted Worksheet");
    setWorksheetText("");
    setQuestions([]);
    setActiveIndex(0);
    setConfirmedOutput(null);
    setCopyNotice("");
    setToolState("empty");
    setStatusMessage("");
  }

  async function copyToClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopyNotice(`${label} copied to clipboard.`);
    } catch {
      setCopyNotice("Clipboard access was blocked by the browser. Select the text manually to copy.");
    }
  }

  // Compute proportional vertical locator bracket on the worksheet photo synced to activeIndex
  const totalQuestions = Math.max(questions.length, 1);
  const clampedActive = Math.min(Math.max(activeIndex, 0), totalQuestions - 1);
  const bracketHeightPct = Math.max(14, Math.min(36, 84 / totalQuestions));
  const bracketTopPct =
    totalQuestions === 1
      ? 10
      : 8 + (clampedActive / (totalQuestions - 1)) * (84 - bracketHeightPct);

  const showWorkspace = Boolean(photoUrl) || questions.length > 0;

  return (
    <section
      id="tool"
      data-capability="worksheet-review"
      data-state={toolState}
      className="tool"
      aria-labelledby="worksheet-tool-heading"
    >
      <div className="tool-header">
        <div>
          <h2 id="worksheet-tool-heading" className="tool-title">
            {title}
          </h2>
          <p className="tool-sub">
            Upload one printed English worksheet photo, review each numbered prompt, and export a ready-to-run Google Forms creation script.
          </p>
        </div>

        <div className="tool-toolbar">
          <button
            type="button"
            className="secondary"
            aria-expanded={moreOptionsOpen}
            onClick={() => setMoreOptionsOpen((open) => !open)}
          >
            More options
          </button>
          {showWorkspace || worksheetText ? (
            <button type="button" className="ghost-btn" onClick={handleReset}>
              Reset workspace
            </button>
          ) : null}
        </div>
      </div>

      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          className={`status-banner${
            toolState === "validation_error" || toolState === "runtime_error"
              ? " error"
              : toolState === "success"
                ? " success"
                : ""
          }`}
        >
          {statusMessage}
        </div>
      ) : null}

      <div
        className={`drop ${photoUrl ? "upload-zone-compact" : "upload-zone"}${isDragging ? " is-over" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          id={fileInputId}
          type="file"
          name="photo"
          accept="image/*"
          className="sr-only-file"
          onChange={handleFileChange}
        />

        {!photoUrl ? (
          <>
            <svg
              className="upload-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <circle cx="9" cy="10" r="2" />
              <path d="M21 15l-4.5-4.5L9 18" />
            </svg>
            <div>
              <p style={{ margin: "0 0 6px", fontWeight: 700 }}>
                Drop a printed worksheet photo here, or choose one from your device
              </p>
              <p style={{ margin: 0, fontSize: 15, color: "var(--text-muted)" }}>
                PNG, JPG, or WebP up to 20 MB · Processed locally in your browser
              </p>
            </div>
            <label htmlFor={fileInputId} className="button" style={{ marginTop: 4 }}>
              Choose a photo
            </label>
          </>
        ) : (
          <>
            <div style={{ fontSize: 16 }}>
              <strong>Selected photo:</strong> {photoName}
              {photoDimensions ? ` (${photoDimensions.width} × ${photoDimensions.height}px)` : ""}
            </div>
            <label htmlFor={fileInputId} className="button secondary" style={{ minHeight: 40, padding: "6px 16px" }}>
              Choose a photo
            </label>
          </>
        )}
      </div>

      {moreOptionsOpen ? (
        <div className="more-options-panel">
          <label className="field-label" htmlFor={titleInputId}>
            Form title
            <input
              id={titleInputId}
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Converted Worksheet"
              maxLength={120}
            />
          </label>

          <label className="field-label" htmlFor={textAreaId}>
            Worksheet text
            <span className="field-hint">
              Paste or fix numbered prompts (1. …, 2. …) and lettered options (A. …, B. …) to rebuild the editable draft.
            </span>
            <textarea
              id={textAreaId}
              data-worksheet-text=""
              rows={6}
              value={worksheetText}
              onChange={(e) => setWorksheetText(e.target.value)}
              placeholder={"1. Name a planet.\n2. Pick a planet.\nA. Mars\nB. Moon"}
            />
          </label>

          <div className="cta-row" style={{ marginTop: 0 }}>
            <button type="button" onClick={handleReplaceDraftFromText}>
              Replace draft with worksheet text
            </button>
          </div>
        </div>
      ) : null}

      {showWorkspace ? (
        <div className="review-grid">
          <div className="photo-pane">
            <div className="photo-pane-header">
              <strong>Worksheet preview</strong>
              {questions.length > 0 ? <span>Active locator: Q{clampedActive + 1}</span> : null}
            </div>
            {photoUrl ? (
              <div className="photo-stage">
                <img src={photoUrl} alt={photoName ? `Uploaded worksheet photo: ${photoName}` : "Uploaded worksheet photo"} />
                {questions.length > 0 ? (
                  <div
                    className="locator-bracket"
                    style={{ top: `${bracketTopPct}%`, height: `${bracketHeightPct}%` }}
                    aria-hidden="true"
                  >
                    <span className="locator-badge">Q{clampedActive + 1}</span>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="photo-stage" style={{ padding: 20, textAlign: "center", color: "var(--text-muted)" }}>
                No photo attached yet. You can review text questions now or choose a photo above for side-by-side checking.
              </div>
            )}
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
              Click any question on the right to move the locator bracket along the worksheet.
            </p>
          </div>

          <div className="draft-pane">
            <div className="draft-header">
              <div>
                <h3 style={{ margin: 0 }}>Reviewed worksheet</h3>
                <p style={{ margin: "2px 0 0", fontSize: 15, color: "var(--text-muted)" }}>
                  {questions.length} {questions.length === 1 ? "question" : "questions"} in draft order
                </p>
              </div>
              <button type="button" className="secondary" style={{ minHeight: 40, padding: "6px 14px" }} onClick={addBlankQuestion}>
                + Add question
              </button>
            </div>

            {questions.length === 0 ? (
              <div className="sub-item" style={{ background: "var(--surface-tint)" }}>
                <p style={{ margin: "0 0 10px" }}>
                  No questions in the draft yet. Open <strong>More options</strong> to enter worksheet text, or click <strong>+ Add question</strong> to start manually.
                </p>
              </div>
            ) : (
              <div className="question-list">
                {questions.map((question, qIndex) => {
                  const isActive = qIndex === clampedActive;
                  return (
                    <article
                      key={question.id}
                      data-question=""
                      data-question-index={qIndex}
                      className={`question-card${isActive ? " is-active" : ""}`}
                      onClick={() => setActiveIndex(qIndex)}
                      onFocus={() => setActiveIndex(qIndex)}
                    >
                      <div className="question-top">
                        <span className="question-num" aria-label={`Question ${qIndex + 1}`}>
                          {qIndex + 1}
                        </span>

                        <div className="question-controls">
                          <select
                            aria-label={`Answer type for question ${qIndex + 1}`}
                            value={question.type}
                            onChange={(e) => updateQuestion(qIndex, { type: e.target.value as QuestionType })}
                          >
                            <option value="short_answer">Short answer</option>
                            <option value="multiple_choice">Multiple choice</option>
                          </select>

                          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 15 }}>
                            <input
                              type="checkbox"
                              checked={question.required}
                              onChange={(e) => updateQuestion(qIndex, { required: e.target.checked })}
                            />
                            Required
                          </label>

                          <button
                            type="button"
                            className="ghost-btn"
                            aria-label={`Move question ${qIndex + 1} up`}
                            disabled={qIndex === 0}
                            onClick={() => moveQuestion(qIndex, -1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="ghost-btn"
                            aria-label={`Move question ${qIndex + 1} down`}
                            disabled={qIndex === questions.length - 1}
                            onClick={() => moveQuestion(qIndex, 1)}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="danger-btn"
                            aria-label={`Delete question ${qIndex + 1}`}
                            onClick={() => removeQuestion(qIndex)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      <label className="field-label">
                        <span className="field-hint">Question prompt</span>
                        <input
                          type="text"
                          value={question.prompt}
                          onChange={(e) => updateQuestion(qIndex, { prompt: e.target.value })}
                          placeholder={`Enter question ${qIndex + 1}`}
                        />
                      </label>

                      {question.type === "multiple_choice" ? (
                        <div className="choice-list">
                          {question.choices.map((choice, cIndex) => (
                            <div key={cIndex} className="choice-row">
                              <span className="choice-letter" aria-hidden="true">
                                {String.fromCharCode(65 + (cIndex % 26))}
                              </span>
                              <input
                                type="text"
                                aria-label={`Question ${qIndex + 1} choice ${String.fromCharCode(65 + (cIndex % 26))}`}
                                value={choice}
                                onChange={(e) => updateChoice(qIndex, cIndex, e.target.value)}
                              />
                              <button
                                type="button"
                                className="ghost-btn"
                                aria-label={`Remove choice ${String.fromCharCode(65 + (cIndex % 26))}`}
                                onClick={() => removeChoice(qIndex, cIndex)}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                          <div>
                            <button
                              type="button"
                              className="ghost-btn"
                              onClick={() => addChoice(qIndex)}
                            >
                              + Add choice
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}

            <div className="draft-footer">
              <button
                type="button"
                onClick={handleConfirmAndDownload}
                disabled={questions.length === 0 || toolState === "processing"}
              >
                Confirm draft and download creation script
              </button>
              <span style={{ fontSize: 15, color: "var(--text-muted)" }}>
                Generates a Google Apps Script (.gs) that creates an unpublished form in your Google account.
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {confirmedOutput ? (
        <section data-tool-output="" className="result" aria-live="polite">
          <h3 style={{ marginBottom: 6 }}>
            Creation script ready: {confirmedOutput.title}
          </h3>
          <p style={{ margin: "0 0 12px" }}>
            Downloaded <strong>{confirmedOutput.filename}</strong> ({confirmedOutput.questions.length}{" "}
            {confirmedOutput.questions.length === 1 ? "question" : "questions"}, confirmed at {confirmedOutput.confirmedAt}).
            Open <a href="https://script.google.com/" target="_blank" rel="nofollow noopener noreferrer">script.google.com</a>,
            paste the file into a new Apps Script project, and run <code>createWorksheetForm</code> to create your unpublished Google Form.
          </p>

          <ol className="result-summary-list">
            {confirmedOutput.questions.map((q) => (
              <li key={q.id}>
                <strong>{q.prompt}</strong>{" "}
                <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
                  ({q.type === "multiple_choice" ? "Multiple choice" : "Short answer"}
                  {q.required ? ", required" : ""})
                </span>
                {q.type === "multiple_choice" && q.choices.length > 0 ? (
                  <ul className="result-choices">
                    {q.choices.map((choice, idx) => (
                      <li key={idx}>
                        {String.fromCharCode(65 + (idx % 26))}. {choice}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>

          <div className="cta-row">
            <button
              type="button"
              onClick={() => triggerFileDownload(confirmedOutput.filename, confirmedOutput.script)}
            >
              Download .gs script again
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => void copyToClipboard(confirmedOutput.script, "Apps Script")}
            >
              Copy Apps Script
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                void copyToClipboard(
                  formatPlainTextDraft(confirmedOutput.title, confirmedOutput.questions),
                  "Plain text draft"
                )
              }
            >
              Copy plain text draft
            </button>
          </div>

          {copyNotice ? (
            <p role="status" style={{ margin: "10px 0 0", fontSize: 15, color: "var(--success)", fontWeight: 600 }}>
              {copyNotice}
            </p>
          ) : null}

          <details className="code-details">
            <summary>Inspect generated Google Apps Script ({confirmedOutput.filename})</summary>
            <pre className="code-pre">
              <code>{confirmedOutput.script}</code>
            </pre>
          </details>
        </section>
      ) : null}

      <p className="privacy-note">{privacyNote}</p>
    </section>
  );
}
