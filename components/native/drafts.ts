import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { nextQuestionId, type DraftQuestion } from "./worksheet-parser";

export type Draft = { title: string; questions: DraftQuestion[] };
export type SavedDraft = Draft & { id: string; updated: number };
export const types = ["short_answer", "multiple_choice", "checkboxes", "paragraph"] as const;
export const hasOptions = (q: DraftQuestion) => q.type === "multiple_choice" || q.type === "checkboxes";

export function valid({ title, questions }: Draft) {
  return Boolean(
    title.trim() &&
    questions.length &&
    questions.every((q) => {
      if (!q.prompt.trim()) return false;
      if (!hasOptions(q)) return true;
      const values = q.choices.map((c) => c.trim());
      return values.length >= 2 && values.every(Boolean) && new Set(values).size === values.length;
    }),
  );
}

const storageKey = "formsprout.drafts.v1";
export function readLibrary(): SavedDraft[] {
  return JSON.parse(localStorage.getItem(storageKey) || "[]");
}
export function writeLibrary(list: SavedDraft[]) {
  localStorage.setItem(storageKey, JSON.stringify(list));
}

// Share only the visible prompts, choices and required flags. The URL fragment
// stays on the client. Treat linked data as untrusted, including size and type.
const maxBytes = 64000;
export function templateURL(draft: Draft) {
  const rows = draft.questions.map((q) => [
    q.prompt,
    types.indexOf(q.type),
    q.required,
    hasOptions(q) ? q.choices : [],
  ]);
  const data = strToU8(JSON.stringify([draft.title, rows]));
  if (
    data.length > maxBytes ||
    rows.length > 300 ||
    rows.some((r) => Array.isArray(r[3]) && r[3].length > 100)
  )
    return "";
  const token = btoa(String.fromCharCode(...deflateSync(data)))
    .replaceAll("/", "_")
    .replaceAll("+", "-")
    .replace(/=+$/, "");
  const url = location.origin + location.pathname + "#template=" + token;
  return url.length <= 7500 ? url : "";
}

export function readTemplate(token: string): Draft {
  if (token.length > 7500) throw Error();
  const bytes = Uint8Array.from(atob(token.replaceAll("_", "/").replaceAll("-", "+")), (c) =>
    c.charCodeAt(0),
  );
  const data = inflateSync(bytes, { out: new Uint8Array(maxBytes + 1) });
  if (data.length > maxBytes) throw Error();
  const [title, rows] = JSON.parse(strFromU8(data));
  if (typeof title !== "string" || !Array.isArray(rows) || rows.length > 300) throw Error();
  const questions = rows.map(([prompt, index, required, choices]) => {
    if (
      !Number.isInteger(index) ||
      !types[index] ||
      typeof prompt !== "string" ||
      typeof required !== "boolean" ||
      !Array.isArray(choices) ||
      choices.length > 100 ||
      choices.some((c) => typeof c !== "string")
    )
      throw Error();
    return { id: nextQuestionId(), prompt, type: types[index], choices, required };
  });
  if (!valid({ title, questions })) throw Error();
  return { title, questions };
}
