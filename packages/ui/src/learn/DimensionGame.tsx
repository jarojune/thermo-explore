/**
 * "Is this formula dimensionally valid?" (curriculum 0.1). Puzzles come from core, where a
 * test checks every verdict against the dimension checker. A free box lets learners check
 * their own formulas with the same checker.
 */

import { useId, useState } from 'react';
import { DIMENSION_PUZZLES, checkFormula, quantitySymbols } from '@thermo/core';

export function DimensionGame() {
  const [i, setI] = useState(0);
  const [guess, setGuess] = useState<boolean | null>(null);
  const [score, setScore] = useState({ right: 0, tried: 0 });
  const [own, setOwn] = useState('E = m * v^2');
  const uid = useId();
  const puzzle = DIMENSION_PUZZLES[i % DIMENSION_PUZZLES.length]!;
  const verdict = checkFormula(puzzle.formula, quantitySymbols(puzzle.symbols));
  const ownCheck = checkFormula(
    own,
    quantitySymbols({
      E: 'E',
      m: 'm',
      v: 'v',
      p: 'p',
      F: 'F',
      t: 't',
      L: 'L',
      A: 'A',
      V: 'V',
      P: 'P',
      T: 'T',
      N: 'N',
    }),
  );

  const answer = (valid: boolean) => {
    if (guess !== null) return;
    setGuess(valid);
    setScore((s) => ({ right: s.right + (valid === puzzle.valid ? 1 : 0), tried: s.tried + 1 }));
  };
  const next = () => {
    setI((k) => k + 1);
    setGuess(null);
  };

  return (
    <section className="dimension-game card" aria-labelledby={`${uid}-h`}>
      <h3 id={`${uid}-h`}>
        Valid or not?{' '}
        <span className="muted small">
          {score.right}/{score.tried} right
        </span>
      </h3>
      <p className="dimension-game__formula" data-testid="puzzle-formula">
        <code>{puzzle.formula}</code>
      </p>
      <p className="muted small">{puzzle.legend}</p>
      <div className="exercise__actions" role="group" aria-label="Your verdict">
        <button
          type="button"
          onClick={() => answer(true)}
          disabled={guess !== null}
          aria-pressed={guess === true}
        >
          Dimensionally valid
        </button>
        <button
          type="button"
          onClick={() => answer(false)}
          disabled={guess !== null}
          aria-pressed={guess === false}
        >
          Not valid
        </button>
        <button type="button" onClick={next}>
          Next formula
        </button>
      </div>
      <p
        aria-live="polite"
        data-testid="puzzle-feedback"
        className={guess === null ? '' : guess === puzzle.valid ? 'is-correct' : 'is-incorrect'}
      >
        {guess === null
          ? ''
          : `${guess === puzzle.valid ? 'Right.' : 'Not quite.'} ${puzzle.explanation} (Checker: ${verdict.message})`}
      </p>
      <details>
        <summary>Check your own formula</summary>
        <label htmlFor={`${uid}-own`}>
          Formula, using E, m, v, p, F, t, L, A, V, P, T, N and constants like k_B (write * for
          times, ^ for powers)
        </label>
        <input
          id={`${uid}-own`}
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          spellCheck={false}
          autoComplete="off"
        />
        <p
          aria-live="polite"
          className={ownCheck.valid ? 'is-correct' : 'is-incorrect'}
          data-testid="own-formula-check"
        >
          {ownCheck.valid ? 'Consistent. ' : 'Inconsistent. '}
          {ownCheck.message}
        </p>
      </details>
    </section>
  );
}
