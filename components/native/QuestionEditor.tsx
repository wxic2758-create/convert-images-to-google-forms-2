import { ArrowDown, ArrowUp, Circle, CheckCircle2, Plus, Trash2, X } from "lucide-react";
import type { Copy } from "@/lib/worksheet";
import { nextQuestionId, type DraftQuestion, type QuestionType } from "./worksheet-parser";
import { types, hasOptions } from "./drafts";

type EditorProps = {
  t: Copy;
  questions: DraftQuestion[];
  onChange: (questions: DraftQuestion[]) => void;
};

export function QuestionEditor({ t, questions, onChange }: EditorProps) {
  function focus(id: string) {
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }
  function add() {
    const id = nextQuestionId();
    onChange([...questions, { id, type: "short_answer", required: false, prompt: "", choices: [] }]);
    focus(id);
  }
  return (
    <>
      {questions.map((q, i) => {
        function change(patch: Partial<DraftQuestion>) {
          onChange(questions.map((item) => (item === q ? { ...q, ...patch } : item)));
        }
        function move(n: number) {
          const reordered = questions.slice();
          reordered.splice(i, 1);
          reordered.splice(i + n, 0, q);
          onChange(reordered);
          focus(q.id);
        }
        function setType(type: QuestionType) {
          const choices = hasOptions({ ...q, type }) && !q.choices.length ? ["", ""] : q.choices;
          change({ type, choices, correct: undefined });
        }
        function removeOption(index: number) {
          const correct =
            q.correct === undefined || q.correct === index
              ? undefined
              : q.correct - Number(q.correct > index);
          change({ choices: q.choices.filter((_, j) => j !== index), correct });
        }
        return (
          <article data-question="" className="question" key={q.id}>
            <div className="row">
              <span className="number">{i + 1}</span>
              <select
                aria-label={t.questions + " " + (i + 1) + " · " + t[q.type]}
                value={q.type}
                onChange={(e) => setType(e.target.value as QuestionType)}
              >
                {types.map((type) => (
                  <option value={type} key={type}>
                    {t[type]}
                  </option>
                ))}
              </select>
              <div className="controls">
                <button className="icon" aria-label={t.up} disabled={!i} onClick={() => move(-1)}>
                  <ArrowUp />
                </button>
                <button
                  className="icon"
                  aria-label={t.down}
                  disabled={i === questions.length - 1}
                  onClick={() => move(1)}
                >
                  <ArrowDown />
                </button>
                <button
                  className="icon remove"
                  aria-label={t.remove}
                  onClick={() => onChange(questions.filter((item) => item !== q))}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
            <textarea
              dir="auto"
              id={q.id}
              rows={2}
              aria-label={t.questions + " " + (i + 1)}
              value={q.prompt}
              onChange={(e) => change({ prompt: e.target.value })}
            />
            {hasOptions(q) && (
              <div>
                {q.choices.map((choice, j) => (
                  <div key={j} className="row option">
                    {q.type === "multiple_choice" && (
                      <button
                        className="icon mark"
                        aria-pressed={j === q.correct}
                        title={t.key}
                        aria-label={t.key + " " + (j + 1)}
                        onClick={() => change({ correct: q.correct === j ? undefined : j })}
                      >
                        {q.correct === j ? <CheckCircle2 /> : <Circle />}
                      </button>
                    )}
                    <input
                      dir="auto"
                      aria-label={t.choice + " " + (j + 1)}
                      value={choice}
                      onChange={(e) =>
                        change({ choices: q.choices.map((value, k) => (j === k ? e.target.value : value)) })
                      }
                    />
                    <button
                      className="icon remove"
                      aria-label={t.remove + " " + t.choice}
                      onClick={() => removeOption(j)}
                    >
                      <X />
                    </button>
                  </div>
                ))}
                <div className="row">
                  <button className="text-button" onClick={() => change({ choices: [...q.choices, ""] })}>
                    <Plus />
                    {t.more}
                  </button>
                  {q.type === "multiple_choice" && (
                    <small title={t.a4}>
                      <CheckCircle2 size={15} />
                      {q.correct === undefined ? "Mark a correct answer" : "Correct answer · 1 pt"}
                    </small>
                  )}
                </div>
              </div>
            )}
            <label className="row tick">
              <input
                type="checkbox"
                checked={q.required}
                onChange={(e) => change({ required: e.target.checked })}
              />
              {t.required}
            </label>
          </article>
        );
      })}
      <button className="secondary add-q" onClick={add}>
        <Plus />
        {t.add}
      </button>
    </>
  );
}
