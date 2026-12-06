# Just

Just owns a repository's recurring commands. Turn a long command or sequence into a recipe once it is about to run a second time; a one-off stays in `Scratch/` until it recurs.

## Find before adding

```bash
just --list            # every recipe, grouped
just --groups          # the groups only
just --show <recipe>   # one recipe's source
```

Reuse or extend the recipe that owns the job before writing a new one.

## Writing a recipe

- Group recipes by purpose in `Code/Just/*.just` files imported by the root `justfile`, with matching `[group('purpose')]` attributes so `just --list` shows the structure. Add to a cohesive file instead of making one file per recipe.
- Keep recurring long paths in descriptive variables in the owning file, derived from `justfile_directory()`. Task-specific Scratch paths are parameters, not permanent defaults.
- Comment above each recipe's attributes: purpose, meaningful inputs, side effects and prerequisites. Comment non-obvious ordering and workarounds where they occur.
- Quote strings in attributes and settings by what they hold. A single-quoted string (`[doc('...')]`) is raw: it has no escapes, so `\'` ends it and Just stops with `unterminated string`. Text with an apostrophe goes in double quotes, which take escapes (`[doc("it's \"done\"")]`), or in triple quotes (`'''it's'''`). Check with `just --list`, which parses the whole file.
- Keep recipes short. Put long lifecycle logic in a focused script, quote path arguments, propagate failures, and report missing inputs descriptively.
- When you introduce a workflow, run it and verify the result.
