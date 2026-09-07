# Form performance benchmarks

Run from the repository root:

```sh
pnpm bench:forms

# Save the current implementation before making changes.
FORMS_BENCH_OUTPUT=.benchmarks/baseline pnpm bench:forms

# Compare an iteration against that baseline, and save its results too.
FORMS_BENCH_BASELINE=.benchmarks/baseline FORMS_BENCH_OUTPUT=.benchmarks/current pnpm bench:forms

# Focus on one workload while iterating (Vitest matches the full test name).
pnpm bench:forms -t 'rows-1000x8.*update'
```

Baseline/output paths must be inside the repository. Use distinct directories
for baseline and output. Results under `.benchmarks/` are ignored by Git.
Keep test names and fixture sizes unchanged when comparing implementations;
regenerate the baseline when changing the workload. Missing baseline files fail
the run instead of silently skipping comparisons.

The suite uses the installed Vitest benchmark engine with a Node environment,
production `NODE_ENV`, one worker, no React compiler, DOM, or coverage overhead.
The library and fixture entry is bundled in memory with Vite on every invocation
to avoid [module-runner overhead](https://vitest.dev/guide/benchmarking#module-runner-overhead)
inside measured functions. It uses current source without writing to `dist/`.
Each workload gets at least 200 ms of warmup and 500 ms of measurement, with
minimum iteration counts. The full suite has 25 cases and usually takes tens of
seconds. Vitest reports latency statistics, throughput, and baseline comparisons;
lower latency and higher throughput are better. Latencies are in milliseconds.
No timing threshold fails CI: use the normal tests to check correctness.

## Workloads

| Scenario                    | Data                                                                                                           |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `wide-100`, `wide-1000`     | Required string fields with length constraints                                                                 |
| `rows-100x8`, `rows-1000x8` | Object arrays with eight required fields per row, distinct row values, numeric IDs, and array size constraints |
| `conditional-100`           | Nested sections with `if`/`then` that toggle a required field                                                  |

| Mode                 | Timed work                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `validate-unchanged` | Validate the same resolved schema and values with a warmed validator; explicitly measures the cache-friendly case                      |
| `validate-edit`      | Validate after a changing field/row/condition; edits and schema resolution happen in an untimed iteration hook                         |
| `update`             | Immutable field edit, the real `computeWorkingValues` pipeline, and the three deep comparisons/reference-reuse steps used by `useForm` |
| `initialize`         | New validator plus schema resolution, population, and validation of populated initial values                                           |
| `submit`             | Repeated submission computation, including removal of redundant values, using populated valid values                                   |

Editing workloads retain the previous values and repeatedly edit the middle
field/row/section, alternating empty and valid text (or toggling a condition).
This keeps the error count bounded regardless of iteration speed, exercises
errors as well as success, and avoids measuring only identical-input cache hits. Fixtures
and schema construction occur outside timing. Each case has its own fixture and
validator. `initialize` measures a fresh validator, not a cold JavaScript engine
or module load; resolver-internal caches can already be warm.

`computeWorkingValues.ts` is shared with the actual form implementation and is
not a new public export. If the reducer's comparison steps change, update the
`update` benchmark accordingly. Fixture specs verify that initial values are
valid and edits produce errors without mutating the source input.

These are synchronous computation benchmarks, not browser keystroke-to-paint
measurements. React rendering, widgets, scheduling, callbacks, and submission
network requests are excluded. Use browser profiling separately when diagnosing
perceived input latency. Small allocation-heavy cases can be noisy because of
GC and timer overhead. Run baseline and candidate on the same machine and Node
version, with other heavy tasks stopped, and repeat runs before trusting a small
difference. Preserve the commit IDs and machine details alongside results when
sharing performance claims.
