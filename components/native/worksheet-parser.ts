export type QuestionType = "short_answer" | "paragraph" | "multiple_choice" | "checkboxes";

export type DraftQuestion = {
  id: string;
  prompt: string;
  type: QuestionType;
  choices: string[];
  required: boolean;
  /** Zero-based, teacher-selected answer for a multiple choice quiz item. */
  correct?: number;
};

let idCounter = 1;

export function nextQuestionId(): string {
  idCounter += 1;
  return `q_${Date.now().toString(36)}_${idCounter}`;
}

// Match numbering only. Normalizing the entire line would also alter math and units.
const digits = "[0-9０-９٠-٩۰-۹०-९๐-๙]{1,3}";
const label =
  "(?:question|q|pregunta|questão|domanda|frage|vraag|soal|câu|вопрос|питання|soru|سؤال|שאלה|प्रश्न|ข้อ|문제|問|第)";
const QUESTION_START = new RegExp(
  `^(?:${label}\\s*)?(?:[(（\\[]${digits}[)）\\]]|${digits}\\s*(?:[.．:：](?!${digits})|[)）\\]、。]|[-–—]\\s+|[題题問번][.．、:：]?)|[①-⑳])\\s*(.+)$`,
  "i",
);

const letter =
  "[a-hＡ-Ｈα-θа-изіїאבגדהוזחأابجدهـوزحकखगघङचछजกขคงจฉชซアイウエオカキク가나다라마바사아甲乙丙丁戊己庚辛]";
const marker = `(?:[(（]${letter}[)）]|${letter}\\s*(?:[.)）\\]、．:：]|-\\s+))`;
const choiceToken = new RegExp(`(?:^|\\s|[?？؟])(${marker})\\s*(?=\\S)`, "gi");
const bullet = /^[-•*▪◦○◯●]\s+(.+)$/;
const checkbox = /^(?:[□☐☑☒]|\[[ xX✓]?\])\s*(.+)$/;

// A single embedded "A." may be a person's initial. Split inside a prompt
// only with two or more markers, or with a marker immediately after a question.
function readChoices(line: string) {
  const box = checkbox.exec(line);
  const option = box || bullet.exec(line);
  if (option) return { prefix: "", choices: [option[1]], boxes: Boolean(box) };

  const tokens = Array.from(line.matchAll(choiceToken));
  if (!tokens.length) return null;
  const first = tokens[0];
  const prefix = line.slice(0, first.index + first[0].indexOf(first[1])).trim();
  if (prefix && tokens.length === 1 && !/[?？؟]$/.test(prefix)) return null;
  const choices = tokens.map((token, i) => {
    const next = tokens[i + 1];
    return line.slice(token.index + token[0].length, next && next.index + next[0].indexOf(next[1])).trim();
  });
  return choices.every(Boolean) ? { prefix, choices, boxes: false } : null;
}

export function parseWorksheetText(raw: string): DraftQuestion[] {
  const lines = String(raw ?? "")
    .split(/\r\n?|\n/)
    .map((line) => line.replace(/^[\u200e\u200f\u202a-\u202e\s]+/, "").trim())
    .filter(Boolean);

  const questions: DraftQuestion[] = [];
  let current: DraftQuestion | undefined;
  const numbered = lines.some((line) => QUESTION_START.test(line));

  for (const line of lines) {
    const start = QUESTION_START.exec(line);
    if (numbered && !start && !current) continue; // Title or instructions.

    const text = start ? start[1] : line;
    const options = readChoices(text);
    const isChoice = options && !options.prefix && !start && current;
    const prompt = isChoice ? "" : options?.prefix || text;
    if (start || !current || (!numbered && !isChoice)) {
      current = { id: nextQuestionId(), prompt, type: "short_answer", choices: [], required: false };
      questions.push(current);
    } else if (prompt) {
      // Wrapped text belongs to the previous answer if choices have started.
      const last = current.choices.length - 1;
      if (last >= 0) current.choices[last] += " " + prompt;
      else current.prompt += " " + prompt;
    }
    if (options && (isChoice || options.prefix)) {
      current.choices.push(...options.choices);
      current.type = options.boxes || current.type === "checkboxes" ? "checkboxes" : "multiple_choice";
    }
  }
  return questions;
}

// Ignore hidden choices and stale answer keys after a change of question type.
// Resolve the answer before filtering empty choices to retain its original index.
function exportItem(q: DraftQuestion) {
  const hasChoices = q.type === "multiple_choice" || q.type === "checkboxes";
  const choices = hasChoices ? [...new Set(q.choices.map((c) => c.trim()).filter(Boolean))] : [];
  const answer =
    q.type === "multiple_choice" && q.correct !== undefined ? q.choices[q.correct]?.trim() || "" : "";
  const type = hasChoices && !choices.length ? "short_answer" : q.type;
  return { prompt: q.prompt.trim(), type, required: q.required, choices, answer };
}

export function formatPlainTextDraft(title: string, questions: DraftQuestion[]): string {
  const header = title.trim() ? `${title.trim()}\n\n` : "";
  const body = questions.map(exportItem).map((q, index) => {
    const lines = [`${index + 1}. ${q.prompt}`];
    q.choices.forEach((choice, i) => {
      const marker = q.type === "checkboxes" ? "☐" : String.fromCharCode(65 + (i % 26)) + ".";
      lines.push(`   ${marker} ${choice}`);
    });
    return lines.join("\n");
  });
  return (header + body.join("\n\n")).trim();
}

function csvCell(text: string): string {
  // OCR text is untrusted. Quote every cell and guard formula-like prefixes,
  // including their fullwidth equivalents, even after leading control marks.
  const guarded = /^[\s\u0000-\u001f\u200b-\u200f\u202a-\u202e]*[=+@＝＋－＠-]/.test(text)
    ? "'" + text
    : text;
  return '"' + guarded.replace(/"/g, '""') + '"';
}

export function formatCSV(questions: DraftQuestion[]): string {
  const items = questions.map(exportItem);
  const count = items.reduce((max, q) => Math.max(max, q.choices.length), 0);
  const columns = Array.from({ length: count }, (_, i) => `choice_${i + 1}`);
  const rows = [
    ["prompt", "type", "required", "correct_answer", ...columns],
    ...items.map((q) => [
      q.prompt,
      q.type,
      String(q.required),
      q.answer,
      ...columns.map((_, i) => q.choices[i] || ""),
    ]),
  ];
  return "\ufeff" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

const formMethods: Record<QuestionType, string> = {
  short_answer: "addTextItem",
  paragraph: "addParagraphTextItem",
  multiple_choice: "addMultipleChoiceItem",
  checkboxes: "addCheckboxItem",
};

export function generateGoogleAppsScript(title: string, questions: DraftQuestion[]): string {
  const items = questions.map(exportItem);
  const lines = [
    "// FormSprout · https://developers.google.com/apps-script/reference/forms/form-app",
    "function createWorksheetForm() {",
    `  const form = FormApp.create(${JSON.stringify(title.trim() || "FormSprout")}, false);`,
  ];
  if (items.some((item) => item.answer)) lines.push("  form.setIsQuiz(true);");

  items.forEach((q, index) => {
    const item = `item${index + 1}`;
    lines.push("", `  const ${item} = form.${formMethods[q.type]}();`);
    lines.push(`  ${item}.setTitle(${JSON.stringify(q.prompt || String(index + 1))});`);
    if (q.answer) {
      const choices = q.choices.map(
        (c) => `    ${item}.createChoice(${JSON.stringify(c)}, ${c === q.answer})`,
      );
      lines.push(`  ${item}.setChoices([\n${choices.join(",\n")}\n  ]);`, `  ${item}.setPoints(1);`);
    } else if (q.choices.length) {
      lines.push(`  ${item}.setChoiceValues(${JSON.stringify(q.choices)});`);
    }
    if (q.required) lines.push(`  ${item}.setRequired(true);`);
  });
  lines.push("", "  Logger.log(form.getEditUrl());", "  return form.getEditUrl();", "}", "");
  return lines.join("\n");
}
