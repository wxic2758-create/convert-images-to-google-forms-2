import languages from "../../lib/languages.json";

type Locale = keyof typeof languages;
type Progress = (fraction: number) => void;
type PickPage = (pages: number) => Promise<number>;

// A bounded raster keeps OCR's intermediate buffers manageable on mobile.
const MAX_EDGE = 2600;

async function renderPhoto(canvas: HTMLCanvasElement, file: File, signal: AbortSignal) {
  const bitmap = await createImageBitmap(file);
  try {
    signal.throwIfAborted();
    const edge = Math.max(bitmap.width, bitmap.height);
    const scale = Math.min(2, MAX_EDGE / edge, Math.max(1, 1500 / edge));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("unreadable");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { pages: 1, text: "" };
  } finally {
    bitmap.close();
  }
}

async function renderPdf(canvas: HTMLCanvasElement, file: File, signal: AbortSignal, pickPage?: PickPage) {
  const [pdf, data] = await Promise.all([import("pdfjs-dist"), file.arrayBuffer()]);
  signal.throwIfAborted();
  pdf.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const task = pdf.getDocument({
    data,
    cMapUrl: "/pdfjs/cmaps/",
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    iccUrl: "/pdfjs/iccs/",
    wasmUrl: "/pdfjs/wasm/",
  });
  const cancel = () => {
    void task.destroy();
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const doc = await task.promise;
    signal.throwIfAborted();
    const selected = doc.numPages > 1 && pickPage ? await pickPage(doc.numPages) : 1;
    signal.throwIfAborted();
    if (!Number.isInteger(selected) || selected < 1 || selected > doc.numPages) throw new Error("unreadable");
    const page = await doc.getPage(selected);
    const { width, height } = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: MAX_EDGE / Math.max(width, height) });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise;

    // Prefer actual typeset text over OCR when a usable text layer exists.
    // Keep line breaks for separating questions and multiple-choice options.
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items) {
      if ("str" in item) text += item.str + (item.hasEOL ? "\n" : "");
    }
    if (text.trim().length < 12 || text.includes("\uFFFD")) text = "";
    return { pages: doc.numPages, text: text.trim() };
  } finally {
    signal.removeEventListener("abort", cancel);
    if (!signal.aborted) await task.destroy();
  }
}

async function recognize(blob: Blob, locale: Locale, progress: Progress, signal: AbortSignal) {
  const { createWorker, OEM } = await import("tesseract.js");
  signal.throwIfAborted();
  // Terminating Tesseract doesn't reject pending jobs. Also settle on abort or
  // initialization error, including while the selected model is downloading.
  let fail!: (reason: unknown) => void;
  const stopped = new Promise<never>((_, reject) => {
    fail = reject;
  });
  const cancel = () => fail(signal.reason);
  signal.addEventListener("abort", cancel, { once: true });
  const loading = createWorker(languages[locale][2], OEM.LSTM_ONLY, {
    workerPath: "/ocr/worker.min.js",
    workerBlobURL: false,
    corePath: "/ocr",
    langPath: "/ocr",
    errorHandler: fail,
    logger: ({ status, progress: amount }) => {
      if (signal.aborted) return;
      if (status === "loading tesseract core") progress(0.15 + amount * 0.1);
      if (status === "loading language traineddata") progress(0.25 + amount * 0.1);
      if (status === "recognizing text") progress(0.35 + Math.min(amount, 1) * 0.64);
    },
  });
  try {
    const worker = await Promise.race([loading, stopped]);
    signal.throwIfAborted();
    const { data } = await Promise.race([worker.recognize(blob), stopped]);
    const text = data.text.trim();
    // Chinese models add spaces between recognized characters and words.
    // Preserve line breaks and spaces in mixed-language text.
    return locale === "zh-CN" || locale === "zh-TW"
      ? text.replace(/(\p{Script=Han}) +(?=[\p{Script=Han}，。？！、；：?!])/gu, "$1")
      : text;
  } finally {
    signal.removeEventListener("abort", cancel);
    void loading.then(
      (worker) => worker.terminate(),
      () => {},
    );
  }
}

/** The caller owns the result's object URL and must revoke it on replacement. */
export async function readPage(
  file: File,
  locale: Locale,
  progress: Progress,
  signal: AbortSignal,
  pickPage?: PickPage,
) {
  const canvas = document.createElement("canvas");
  try {
    signal.throwIfAborted();
    progress(0);
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const page = isPdf
      ? await renderPdf(canvas, file, signal, pickPage)
      : await renderPhoto(canvas, file, signal);
    signal.throwIfAborted();
    progress(0.1);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    if (!blob) throw new Error("unreadable");
    signal.throwIfAborted();
    const text = page.text || (await recognize(blob, locale, progress, signal));
    signal.throwIfAborted();
    if (!/[\p{L}\p{N}]/u.test(text)) throw new Error("unreadable");
    progress(1);
    return { text, image: URL.createObjectURL(blob), pages: page.pages };
  } catch (cause) {
    signal.throwIfAborted();
    throw new Error("unreadable", { cause });
  } finally {
    canvas.width = canvas.height = 0;
  }
}
