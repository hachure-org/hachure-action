# hachure-action

Run any command in CI and emit the outcome as a
[Hachure](https://hachure.org) TrustBundle — a portable, recomputable trust
record (claim + evidence + policy + verification event) instead of a green
checkmark that evaporates when the run page is closed.

```yaml
- uses: hachure-org/hachure-action@v1
  with:
    run: npm test

- uses: actions/upload-artifact@v4
  with:
    name: trust-bundle
    path: trust-bundle.json
```

Anyone who receives the bundle can re-derive its status with nothing but the
`hachure` npm package:

```sh
npx hachure derive trust-bundle.json
npx hachure validate trust-bundle.json   # requires ajv
```

## What it emits

One claim about your repository at the attested commit (`git:<sha>` integrity
ref), with the command's output as entailing `test_output` evidence, a
commit-scoped `VerificationPolicy`, and a `verified` VerificationEvent. The
claim's **value is the outcome**: if the command fails, the bundle honestly
records `value: false` — a verified claim that the suite fails travels just as
well as one that it passes (set `fail-on-error: false` to keep the job green
while still emitting).

Because the policy is commit-scoped, a consumer deriving the bundle against a
*newer* commit sees the claim go `stale` on its own — freshness is in the
format, not the dashboard.

## Inputs

| Input | Default | Purpose |
|---|---|---|
| `run` | (required) | Command to run; exit code + output become evidence. |
| `subject-type` | `git-repository` | What kind of thing the claim is about. |
| `subject-id` | `<owner>/<repo>@<sha>` | Subject identifier. |
| `field-or-behavior` | `test-suite-passes` | What is being asserted. |
| `producer-id` | repo name | Stable producer id (merge semantics, [merge.md §2](https://github.com/hachure-org/spec/blob/main/merge.md)). |
| `output` | `trust-bundle.json` | Where to write the bundle. |
| `fail-on-error` | `true` | Fail the step when the command fails (bundle is emitted either way). |

## Multiple checks, one ledger

Run the action once per check with distinct `field-or-behavior` values, then
merge the bundles — order doesn't matter, and disagreements are surfaced, not
overwritten:

```sh
npx hachure merge tests.json lint.json audit.json > merged.json
npx hachure derive merged.json
```

## License

MIT
