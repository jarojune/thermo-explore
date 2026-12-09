/**
 * Parametrized exercises (architecture §6.4). Each instance draws fresh numbers from a seed.
 * The answer is computed through the equation registry, so an answer key can never disagree
 * with the equations it teaches. Checking is unit-aware: "233 kPa" and "2.33 bar" are the same
 * answer.
 */

import { getQuantity, requireQuantity } from '../quantities/quantities';
import { createRng } from '../numerics/rng';
import { UnitError, fromSI, parseQuantity, parseUnit, toSI } from '../units/units';
import { dimEquals } from '../units/dimension';

export type ExerciseValues = Readonly<Record<string, number>>;

export interface ExerciseParam {
  /** Quantity id (gives the dimension and symbol). */
  readonly quantity: string;
  /** Range in the display unit. Drawn uniformly, then rounded to `decimals`. */
  readonly range: readonly [number, number];
  /** Unit the value is shown in. */
  readonly unit: string;
  readonly decimals?: number;
}

export interface ExerciseSpec {
  readonly id: string;
  readonly title: string;
  readonly params: Readonly<Record<string, ExerciseParam>>;
  /** Prompt text; `show(key)` formats a drawn value with its unit. */
  readonly prompt: (show: (key: string) => string, v: ExerciseValues) => string;
  readonly answer: {
    readonly quantity: string;
    /** Unit the answer is displayed in. Any unit of the same dimension is accepted. */
    readonly unit: string;
    /** Compute the answer in SI from SI inputs. */
    readonly compute: (v: ExerciseValues) => number;
    readonly significant?: number;
  };
  /** Relative tolerance for a correct answer. */
  readonly tolerance: number;
  readonly hints: readonly string[];
  /** Worked solution, step by step. */
  readonly solution: (
    show: (key: string) => string,
    answer: string,
    v: ExerciseValues,
  ) => readonly string[];
  /** Equation ids the exercise exercises. */
  readonly equations: readonly string[];
}

export interface Exercise extends ExerciseSpec {
  instance(seed: number): ExerciseInstance;
}

export interface ExerciseInstance {
  readonly seed: number;
  /** Drawn values, SI. */
  readonly values: ExerciseValues;
  readonly prompt: string;
  /** Answer, SI. */
  readonly answerSI: number;
  /** Answer formatted in the display unit, e.g. "233 kPa". */
  readonly answerText: string;
  readonly solution: readonly string[];
  check(input: string): AnswerCheck;
}

export interface AnswerCheck {
  readonly status: 'correct' | 'incorrect' | 'unreadable' | 'wrong-dimension';
  readonly message: string;
  /** The learner's answer in SI, when it could be read. */
  readonly si?: number;
}

export function formatValue(x: number, unit: string, significant = 3): string {
  const v = Number(x.toPrecision(significant));
  const abs = Math.abs(v);
  const text =
    abs !== 0 && (abs >= 1e6 || abs < 1e-3) ? v.toExponential(significant - 1) : String(v);
  return unit && unit !== '1' ? `${text} ${unit}` : text;
}

export function defineExercise(spec: ExerciseSpec): Exercise {
  for (const [k, p] of Object.entries(spec.params)) {
    const q = getQuantity(p.quantity);
    if (!q) throw new Error(`${spec.id}: param "${k}" uses unknown quantity "${p.quantity}"`);
    if (!dimEquals(parseUnit(p.unit).dimension, q.dimension))
      throw new Error(`${spec.id}: unit "${p.unit}" does not fit quantity "${p.quantity}"`);
  }
  const answerQ = requireQuantity(spec.answer.quantity);
  if (!dimEquals(parseUnit(spec.answer.unit).dimension, answerQ.dimension))
    throw new Error(
      `${spec.id}: answer unit "${spec.answer.unit}" does not fit "${spec.answer.quantity}"`,
    );

  function instance(seed: number): ExerciseInstance {
    const rng = createRng(seed);
    const shown: Record<string, string> = {};
    const values: Record<string, number> = {};
    for (const [k, p] of Object.entries(spec.params)) {
      const factor = 10 ** (p.decimals ?? 0);
      const display = Math.round(rng.uniform(p.range[0], p.range[1]) * factor) / factor;
      values[k] = toSI(display, p.unit);
      const digits = display.toFixed(p.decimals ?? 0);
      shown[k] = p.unit === '1' ? digits : `${digits} ${p.unit}`;
    }
    const show = (key: string) => {
      const s = shown[key];
      if (s === undefined) throw new Error(`${spec.id}: no parameter "${key}"`);
      return s;
    };
    const answerSI = spec.answer.compute(values);
    const answerText = formatValue(
      fromSI(answerSI, spec.answer.unit),
      spec.answer.unit,
      spec.answer.significant,
    );

    function check(input: string): AnswerCheck {
      const text = input.trim();
      if (!text)
        return { status: 'unreadable', message: 'Type a number, with a unit if you like.' };
      let parsed;
      try {
        // A bare number is read in the answer's display unit.
        parsed = /^[-+−]?[\d.]+(e[-+]?\d+)?$/i.test(text)
          ? parseQuantity(`${text} ${spec.answer.unit}`)
          : parseQuantity(text);
      } catch (e) {
        return {
          status: 'unreadable',
          message: e instanceof UnitError ? e.message : 'Could not read that answer.',
        };
      }
      if (!dimEquals(parsed.unit.dimension, answerQ.dimension)) {
        return {
          status: 'wrong-dimension',
          message: `That is not a ${answerQ.name.toLowerCase()}: check the unit.`,
          si: parsed.si,
        };
      }
      const rel = Math.abs(parsed.si - answerSI) / Math.abs(answerSI);
      return rel <= spec.tolerance
        ? { status: 'correct', message: `Correct: ${answerText}.`, si: parsed.si }
        : {
            status: 'incorrect',
            message: 'Not quite. Try a hint, or check your units.',
            si: parsed.si,
          };
    }

    return {
      seed,
      values,
      prompt: spec.prompt(show, values),
      answerSI,
      answerText,
      solution: spec.solution(show, answerText, values),
      check,
    };
  }

  return Object.freeze({ ...spec, instance });
}
