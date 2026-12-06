# Pointer readme

A folder in the code tree may carry a pointer `readme.md`: a few lines that tell a reader who arrived there by search which doc covers this code. It is optional, never required. This page says what it holds, where one is worth adding, how to keep it from turning into a doc, and how it differs from a root `README.md`.

## What it holds

An H1 and three to five lines: what the folder holds, and a link to the one linker or doc in `Project_Manag/Docs/` that covers it. The file name is lowercase, like every `.md` file.

It holds no steps, numbers or history. It never replaces that doc and never repeats its content, so each fact keeps one home.

```markdown
# Text_Catalog

Every text a person reads, one message per variable, grouped by the area that owns it. Which words to write is decided in [Voice](../../Project_Manag/Docs/Brand/Voice/voice.md). Read it before adding or changing a text here.
```

## Where to add one

At the root of an area, not in every folder:

- where a recorded decision or a production rule binds the code;
- where people arrive by search instead of through `doc_Start.md`, for example deep inside a nested folder tree.

## Keeping it a pointer

- A change that moves or renames the doc fixes the pointer in the same change, like a linker.
- A pointer that grows past a few lines has become a doc. Move the content into the docs tree, where a linker can route to it, and leave the pointer behind. See [Failure modes](../Writing/failure_Modes.md), "Readme that becomes the doc".

## Not the root README

A root `README.md` is a different, optional file. Only a repository published publicly needs one, as the platform's landing page. A private repository has `doc_Start.md` as its entry.
