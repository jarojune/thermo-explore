# Authoring guide

How to add physics and content so it is rendered, reused and tested automatically.

## Add a quantity

Quantities live in `packages/core/src/quantities/quantities.ts`. Each one has an id, a LaTeX
symbol, an SI dimension and unit, display units, a description and a `typical` range (used
to sample random test inputs). Check the glossary first: reuse an existing quantity rather
than adding a near-duplicate.

## Add an equation

1. Define it with `defineEquation` in the unit module it belongs to
   (`packages/core/src/equations/unitN-*.ts`), then add it to that module's ordered
   `UNITN_EQUATIONS` list. A test fails if you forget.
2. Give:
   - `symbols`: local name → quantity id. Use the long form for a role-specific LaTeX or
     name (`T_h`, "Hot reservoir temperature") or for quantities that can be negative
     (`signed: true`).
   - `constants`: ids from `constants.ts`. Solvers receive constants as their second
     argument. **Never import constants inside a solver**: the dimensional test rescales
     the injected values.
   - `solve`: closed forms for whichever symbols have them. Symbols without one are solved
     numerically.
   - `validity`, `derivedFrom`, and at least one worked `example` whose expected value comes
     from an independent source (a reference, a hand calculation, or a separate script).
   - `sample` if random inputs need constraints (e.g. `T_c < T_h`).
3. Run `pnpm test`. The contract suite checks the new equation automatically:
   - **examples:** the worked examples reproduce,
   - **round trip:** solving for any symbol from the others recovers it,
   - **dimensions:** rescaling the SI base units rescales every solver's output correctly.

## Add a concept page

1. Create `apps/site/src/content/concepts/<n>-<m>-<slug>/index.mdx` with frontmatter:
   `id`, `number`, `title`, `unit`, `summary`, `status`, `prerequisites`, `equations`,
   `engines`, `objectives`. The schema lives in `apps/site/src/content.config.ts`.
2. Write the narrative in MDX. Use `<Tex tex="..." />` for inline math and
   `<Tex display tex="..." />` for displayed math. Do not put LaTeX in frontmatter, which is
   plain text.
3. Equations listed in `equations` are rendered at the end of the page from the registry,
   with their symbols, validity and worked examples. To show one in the middle of the text,
   use `<EquationCard id="..." />`.
4. Run `pnpm check:content`. It checks that prerequisites exist, come earlier in the
   curriculum and form no cycles, and that every equation and engine id resolves.

## Before pushing

`pnpm verify` runs everything CI runs: lint, formatting, typecheck, layering rules, tests,
content check and the site build.
