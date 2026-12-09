/**
 * A parametrized exercise (architecture §6.4): fresh numbers on demand, unit-aware checking,
 * hints one at a time, and a worked solution. The answer comes from the equation registry.
 */

import { useId, useMemo, useState } from 'react';
import { type AnswerCheck, getExercise } from '@thermo/core';

export interface ExerciseProps {
  id: string;
  seed?: number;
}

export function Exercise({ id, seed: initialSeed = 1 }: ExerciseProps) {
  const ex = getExercise(id);
  if (!ex) throw new Error(`Unknown exercise "${id}"`);
  const [seed, setSeed] = useState(initialSeed);
  const inst = useMemo(() => ex.instance(seed), [ex, seed]);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<AnswerCheck | null>(null);
  const [hints, setHints] = useState(0);
  const [solution, setSolution] = useState(false);
  const uid = useId();

  const fresh = () => {
    setSeed((s) => s + 1);
    setAnswer('');
    setResult(null);
    setHints(0);
    setSolution(false);
  };

  return (
    <section className="exercise" aria-labelledby={`${uid}-title`} data-exercise={id}>
      <h3 id={`${uid}-title`}>
        Exercise: {ex.title} <span className="muted small">#{seed}</span>
      </h3>
      <p className="exercise__prompt" data-testid="exercise-prompt">
        {inst.prompt}
      </p>
      <form
        className="exercise__answer"
        onSubmit={(e) => {
          e.preventDefault();
          setResult(inst.check(answer));
        }}
      >
        <label htmlFor={`${uid}-answer`}>
          Your answer (with a unit, e.g. “{ex.answer.unit === '1' ? '0.5' : `12 ${ex.answer.unit}`}
          ”)
        </label>
        <div className="exercise__row">
          <input
            id={`${uid}-answer`}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            aria-describedby={`${uid}-feedback`}
          />
          <button type="submit" className="primary">
            Check
          </button>
        </div>
        <p
          id={`${uid}-feedback`}
          className={`exercise__feedback ${result ? `is-${result.status}` : ''}`}
          aria-live="polite"
          data-testid="exercise-feedback"
        >
          {result?.message}
        </p>
      </form>
      {hints > 0 && (
        <ol className="exercise__hints">
          {ex.hints.slice(0, hints).map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ol>
      )}
      <div className="exercise__actions">
        <button
          type="button"
          onClick={() => setHints((h) => h + 1)}
          disabled={hints >= ex.hints.length}
        >
          {hints === 0 ? 'Hint' : hints >= ex.hints.length ? 'No more hints' : 'Another hint'}
        </button>
        <button type="button" onClick={() => setSolution((s) => !s)} aria-expanded={solution}>
          {solution ? 'Hide solution' : 'Show solution'}
        </button>
        <button type="button" onClick={fresh}>
          New numbers
        </button>
      </div>
      {solution && (
        <ol className="exercise__solution" data-testid="exercise-solution">
          {inst.solution.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      )}
    </section>
  );
}
