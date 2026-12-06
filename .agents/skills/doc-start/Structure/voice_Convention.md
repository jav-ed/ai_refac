# Voice convention

Every project has one main voice file at `Project_Manag/Docs/Brand/Voice/voice.md`. It says how the project speaks in everything a person reads: screens, pages, mails, notices, error messages and the docs themselves. This page says what the file holds, when a topic gets its own file beside it, and how the rest of the docs point to it.

A project without public pages still needs it. An agent that writes one error message or one mail has to learn the house voice from somewhere, and without this file every agent invents its own.

## The folder

```
Project_Manag/Docs/Brand/
├── linker_Brand.md          # area summary; links to Voice/voice.md and the other brand docs
├── Voice/
│   ├── voice.md             # the main voice file: the rules every text follows
│   └── <topic>.md           # one file per topic that only some texts need
└── <logo, fonts, colours…>  # other brand material, beside Voice/, added when it exists
```

## The main file

`voice.md` follows the navigation-first shape, like every doc:

1. **A summary:** who reads the project's texts and how it wants to sound to them, in a few sentences.
2. **The rules for every text:** what a writer needs for most texts, inline, each rule short, with its reason and an example where that helps.
3. **Links to the topic files:** one line per file, with a description that says when to read it.

It states lasting rules. Review logs, status lists and the history of how a rule was reached do not belong in it.

## A topic file

A topic that only some texts need gets its own file in `Voice/`: one language, one subject (how names and titles are written, how money is worded), one kind of message (mails, notices). The main file keeps one line and the link, so a writer who does not touch the topic never loads it.

Split when the topic is needed by itself, or when it has grown enough to push the rules for every text out of sight. A rule of two lines stays in the main file. A topic file opens with what it owns and links back to the main file.

## How the docs point to it

- `linker_Brand.md` links to `Voice/voice.md`, the door, and names the topics behind it in the description. It does not list the topic files; `voice.md` does.
- `doc_Start.md` links to the Brand linker like to any other area.
- A code folder that holds texts a person reads may carry a pointer `readme.md` to the voice file or to the one topic file that binds it (see [Pointer readme](pointer_Readme.md)).
- A project whose voice rules live somewhere else moves them here and updates the links in the same change. Two voice homes drift apart.

## Template

`bootstrap.sh` writes this stub when the file is missing. Replace every placeholder; delete a heading the project has nothing for yet.

```markdown
# Brand: Voice

*This is the main voice file: how this project speaks in everything a person reads (screens, pages, mails, notices, error messages, docs). It holds the rules every text follows. A topic that only some texts need has its own file in this folder and is linked at the end, so open it only when the task calls for it.*

Who reads our texts and how we want to sound to them. Replace this paragraph with two or three sentences.

## Rules for every text

- Replace with the first rule: one line, its reason, and a short example where that helps.

## Words we choose

| We say | Never | Why |
| --- | --- | --- |
| the word we use | the word we avoid | the reason, in a few words |

## Topics with their own file

- (None yet. Add `[Short label](topic.md): when to read it` once a topic only some texts need gets its own file.)
```
