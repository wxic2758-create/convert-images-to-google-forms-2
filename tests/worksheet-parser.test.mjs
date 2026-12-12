import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import {
  parseWorksheetText, formatPlainTextDraft, formatCSV, generateGoogleAppsScript,
} from "../components/native/worksheet-parser.ts";

test("skips headings and combines wrapped lines without splitting decimals", () => {
  const [first, last] = parseWorksheetText("Quiz\r\nQ1. What is\r\n2.75 kg in grams?\r\n(A) 27.5 (B) 2750\r\ngrams\r\n2) Explain.");
  assert.equal(first.prompt, "What is 2.75 kg in grams?");
  assert.deepEqual(first.choices, ["27.5", "2750 grams"]);
  assert.equal(first.type, "multiple_choice");
  assert.equal(last.prompt, "Explain.");
  assert.equal(last.type, "short_answer");
  assert.notEqual(first.id, last.id);
});

test("keeps original characters in multilingual inline choices", () => {
  const questions = parseWorksheetText("第１题：哪个更大？Ａ）2² Ｂ）√2\nسؤال ٢: ما اللون؟ أ) أحمر ب) أخضر\n(३) रंग? क) लाल ख) नीला");
  assert.deepEqual(questions.map(q => q.choices), [["2²", "√2"], ["أحمر", "أخضر"], ["लाल", "नीला"]]);
  assert.deepEqual(questions.map(q => q.prompt), ["哪个更大？", "ما اللون؟", "रंग?"]);
});

test("unnumbered prompts, bullets and boxes work without guessing answer keys", () => {
  assert.deepEqual(parseWorksheetText(" \r\n "), []);
  const [q1, q2] = parseWorksheetText("Who is A. Smith?\n• One\n- Two\nWhich?\n☐ Red\n[x] Blue");
  assert.equal(q1.prompt, "Who is A. Smith?");
  assert.deepEqual(q1.choices, ["One", "Two"]);
  assert.equal(q2.type, "checkboxes");
  assert.equal(q2.correct, undefined);
  assert.equal(formatPlainTextDraft("", [q2]), "1. Which?\n   ☐ Red\n   ☐ Blue");
});

test("CSV protects formula prefixes and keeps columns aligned with escaped data", () => {
  const csv = formatCSV([
    { prompt: '=1,"q"', type: "multiple_choice", choices: ["＠a", "B"], correct: 0, required: true },
    { prompt: "x\ny", type: "paragraph", choices: ["secret"], correct: 0, required: false },
  ]);
  assert.equal(csv, '\ufeff"prompt","type","required","correct_answer","choice_1","choice_2"\r\n' +
    '"\'=1,""q""","multiple_choice","true","\'＠a","\'＠a","B"\r\n' +
    '"x\ny","paragraph","false","","",""\r\n');
});

test("generated script creates a private quiz and grades only the teacher's selected choice", () => {
  const title = 'Final "quiz"\n✓';
  const prompt = '"); throw new Error();//';
  const script = generateGoogleAppsScript(title, [
    { prompt, type: "multiple_choice", choices: ["", "x", "y"], required: true, correct: 2 },
    { prompt: "Write.", type: "paragraph", choices: [], required: false },
    { prompt: "Check.", type: "checkboxes", choices: ["A", "B"], required: false },
    { prompt: "Explain.", type: "short_answer", choices: [], required: false },
  ]);
  const calls = [];
  const record = name => (...args) => { calls.push([name, ...args]); };
  const item = {
    setTitle: record("title"), setRequired: record("required"), setPoints: record("points"),
    createChoice: (label, correct) => [label, correct],
    setChoices: choices => record("choices")(...choices),
    setChoiceValues: choices => record("values")(...choices),
  };
  const form = {
    setIsQuiz: record("quiz"), getEditUrl: () => "edit",
    addMultipleChoiceItem: () => item, addTextItem: () => item,
    addCheckboxItem: () => item, addParagraphTextItem: () => item,
  };
  const result = runInNewContext(script + "\ncreateWorksheetForm()", {
    FormApp: { create: (...args) => { record("create")(...args); return form; } },
    Logger: { log: record("log") },
  });
  assert.equal(result, "edit");
  assert.deepEqual(calls, [
    ["create", title, false], ["quiz", true], ["title", prompt],
    ["choices", ["x", false], ["y", true]], ["points", 1], ["required", true],
    ["title", "Write."], ["title", "Check."], ["values", "A", "B"], ["title", "Explain."], ["log", "edit"],
  ]);
});

test("without a valid key, a draft stays an ungraded form", () => {
  const script = generateGoogleAppsScript("Demo", [
    { prompt: "Pick.", type: "multiple_choice", choices: ["X", "Y"], correct: 4, required: false },
  ]);
  assert.match(script, /setChoiceValues/);
  assert.doesNotMatch(script, /setIsQuiz|setPoints/);
});
