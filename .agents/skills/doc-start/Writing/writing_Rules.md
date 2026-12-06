# Writing Rules

The full ruleset for `doc_Start.md`, linker files and leaf docs. The rules used in nearly every task are also inline in [SKILL.md](../SKILL.md); this page adds the rest and the style conventions.

## Structure

1. Open `doc_Start.md` with the navigation-first preamble.
   - One short paragraph, written so the reader (often an agent) immediately understands how the file is structured: a summary, key entry-point files, and labeled links to topic areas, with the explicit cue that the labels are written so the reader can decide what to open without clicking.
   - The wording is intentionally consistent across repos. The canonical text lives in the [doc_Start template](../Templates/doc_Start_Template.md); copy it verbatim and adapt only if the user asks.
   - The preamble comes before the summary (rule 2). It teaches the reader how to use the file before the file starts giving them content.
2. Then write the summary of the repo.
   - One short paragraph: what it is, what it does and its broad shape. Then the key entry-point files, one line each.
3. `doc_Start.md` and linker files summarize and route. The explanation lives in the leaf.
   - Each opens with a summary of its area and then lists its links. Keep the structure shallow, not the label text.
4. Prefer progressive disclosure, at every level.
   - Short summary first, link second, deep detail in the target file.
   - A leaf doc follows it too: it opens with a short summary of what it owns and covers one topic. A leaf that holds several topics needed separately is split into a folder with a linker or a short main file, never extended further.
5. Write link labels that carry the decision.
   - The reader must be able to make a routing decision without clicking. A bare area name ("Architecture") or a file name (`podman.md`) is not enough. Give a label that says what it is (`Podman container standards`) and a description of the kinds of questions or tasks that belong there.
6. Every area has a `linker_<Area>.md`. A sub-folder gets its own linker once it holds several docs.
   - The parent then points to that sub-linker (e.g. `Pages/About/linker_About.md`) and does not list the leaf files inside it. The parent links to the door, the sub-linker handles the room.
7. One home per fact.
   - Shared content belongs in one file. Link to it everywhere else.
8. Do not dump every doc into `doc_Start.md`.
   - Only include what helps the reader decide where to go next.
9. Keep agency with the reader.
   - No reading order, no guided path, no "start here first" unless explicitly asked. The goal is to avoid loading the agent with context it did not ask for.

## Style conventions

These apply to `doc_Start.md`, all linker files, and any prose inside the docs tree. The agent reads the docs to learn house style; if the docs violate their own rules, every blog and doc the agent writes will mirror the violation.

10. No em-dashes ("—").
    - In nav lists, use a colon between the link and its description: `[Title](path.md): description`.
    - In prose, replace with commas, colons, periods, or parens depending on context.
    - The only acceptable em-dashes are inside literal quoted output strings or table cells used as "not applicable" markers.
11. Use *inshallah* where there is genuine future intent or uncertainty.
    - Mid-sentence flow: `"will inshallah do X"`, `"could inshallah become Y"`, `"posts will inshallah get written when..."`.
    - Never end-of-sentence with a comma. Never force it into present-tense rules or factual descriptions.
    - Full rules: see the `inshallah` skill.
12. Name skills and sibling repositories, do not give their paths.
    - A skill: "the `inshallah` skill". The agent knows skills by name. A skill is not a repository and is not listed in `internal_Repo_Paths.md`.
    - A sibling repository: its shortcut name and the path inside it. The absolute path stands only in `internal_Repo_Paths.md` ([Several repositories](../Structure/several_Repos.md)).
    - A command that runs a script inside a skill is the one place a skill path may appear.
13. H1 sibling consistency.
    - When several files share a folder, their H1s should follow the same pattern. If three siblings use `# Topic: Subtopic`, a fourth should not be `# Topic Subtopic` or `# Subtopic`. Match the pattern of the majority.
