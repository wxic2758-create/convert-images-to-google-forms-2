import { useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import type { Draft } from "./drafts";

export function StudentPreview({ draft }: { draft: Draft }) {
  const [result, setResult] = useState<string>();
  return (
    <form
      className="student"
      onSubmit={(e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const keys = draft.questions.filter((q) => q.type === "multiple_choice" && q.correct !== undefined);
        const points = keys.filter((q) => fields.get(q.id) === String(q.correct)).length;
        setResult(
          keys.length
            ? points + " / " + keys.length + " correct on graded questions."
            : "All required fields are complete.",
        );
      }}
      onReset={() => setResult(undefined)}
      onChange={() => setResult(undefined)}
    >
      <h3 dir="auto">{draft.title}</h3>
      <p>
        Try the questions before you export. Responses stay in this preview and disappear when you close it.
      </p>
      {draft.questions.map((q, i) => (
        <fieldset key={q.id}>
          <legend dir="auto">
            {i + 1}. {q.prompt}
            {q.required && <span> *</span>}
          </legend>
          {q.type === "short_answer" ? (
            <input required={q.required} name={q.id} aria-label={q.prompt} dir="auto" />
          ) : q.type === "paragraph" ? (
            <textarea required={q.required} name={q.id} aria-label={q.prompt} dir="auto" />
          ) : (
            q.choices.map((choice, j) => (
              <label key={j} className="row">
                <input
                  type={q.type === "multiple_choice" ? "radio" : "checkbox"}
                  name={q.id}
                  value={j}
                  required={q.required && (q.type === "multiple_choice" || j === 0)}
                  onChange={(e) => {
                    // A required checkbox group needs any one checked, never all.
                    if (q.type === "checkboxes" && q.required) {
                      const group = e.currentTarget.closest("fieldset")!;
                      group.querySelector("input")!.required = !group.querySelector(":checked");
                    }
                  }}
                />
                <bdi>{choice}</bdi>
              </label>
            ))
          )}
        </fieldset>
      ))}
      <div className="row">
        <button type="submit">
          <CheckCircle2 />
          Check preview
        </button>
        <button
          type="reset"
          className="text-button"
          onClick={(e) => {
            e.currentTarget.form?.querySelectorAll("fieldset").forEach((field, i) => {
              if (draft.questions[i].type === "checkboxes" && draft.questions[i].required)
                field.querySelector("input")!.required = true;
            });
          }}
        >
          <RotateCcw />
          Reset
        </button>
      </div>
      <strong role="status">{result}</strong>
    </form>
  );
}
