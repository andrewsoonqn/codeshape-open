# codeshape-open

Read prose like code.

Paste a wall of text and it is relaid so it is easier to scan: one idea per line, indented clauses, and colors for the words that change the meaning. It all runs in your browser, or as a small CLI. Nothing is sent to a server.

**If this helps you read, please star the repo.**

![codeshape-open reshaping a short essay](screenshot.png)

## Formatting rules

The reshaper is deterministic. It does not call an API or an LLM.

**Sentence splitting.** A new sentence starts after `.`, `!`, `?`, or an ellipsis, plus any trailing quotes or brackets, when the next token starts with a capital letter or a digit.

**Abbreviations.** Common abbreviations do not end a sentence: `Dr.`, `Mr.`, `Mrs.`, `Ms.`, `e.g.`, `i.e.`, `U.S.`, `a.m.`, `p.m.`, month names, and similar titles, plus single-letter initials such as `J.`.

**Clause breaks before joiners, with nesting depth.** A new indented line can start before a joiner when the current clause is already long enough and enough text remains:

- Subordinators (`because`, `since`, `although`, `though`, `while`, `whereas`, `unless`, `until`, `if`, `when`, `whenever`, `which`, `who`, `whom`, `whose`, `where`, `before`, `after`, `once`): break if the current segment is at least 14 characters and at least 14 remain. These nest one level deeper than the line above, capped at depth 2.
- Coordinators (`and`, `but`, `or`, `so`, `yet`, `nor`): same idea, but the current segment must be at least 24 characters. These sit at depth 1.
- Sentence adverbs (`however`, `therefore`, `thus`, `also`, `instead`, `otherwise`, `meanwhile`, `then`, `still`, `besides`, `moreover`, `furthermore`, `anyway`): same thresholds as subordinators, at depth 1.

The first segment of a sentence stays at indent 0. Later segments are at least indent 1. A trailing segment shorter than 10 characters is merged back into the line above.

**Punctuation breaks.** A comma, colon, semicolon, or dash can also start a new level-1 line once the current segment is at least 18 characters and at least 12 remain.

**Aside comments.** A balanced `(...)` whose inner text is at least 14 characters is pulled onto its own italic comment line, indented under the clause it came from (capped at depth 3). Short asides and unmatched parentheses stay inline.

**Wrap widths.** Lines wrap to a chosen width: narrow 40, normal 56, or wide 76 characters, minus 2 characters per indent level. If the last few words of a line include a soft word (`that`, `to`, `of`, `in`, `on`, `for`, `with`, `about`, `from`, `into`, `by`, `as`, `than`, `like`), the break prefers to fall before the rightmost of those so the preposition starts the next line. Headings and list items are detected as well (markdown `#` headings, and lines starting with `-`, `*`, or `1.`).

**Color legend.**

- Purple: joiners and sentence adverbs (the words above)
- Pink: negations (`not`, `no`, `never`, `nor`, `none`, `nothing`, `nobody`, `nowhere`, `cannot`, contracted negatives, `without`)
- Blue: mid-sentence Capitalized names; bold blue for 2+ letter acronyms (`ADHD`, `NASA`)
- Amber: numbers and simple units (`120`, `3.5%`, `$40`, `3:30`)
- Green: quoted spans
- Gray italic: parenthetical comment lines
- Underlined blue: `http://` and `https://` URLs

The first real token of a sentence is not treated as a name. You can turn the colors off, switch light and dark themes, change text size and spacing, fold a paragraph, or use focus mode to dim everything but the current sentence. On the page: `j`/`k` move, `f` toggles focus, `z` or Enter folds, `g`/`G` jump to the start or end.

## Usage

### Web page

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit http://127.0.0.1:8000/. Paste text on the left, or drop a `.txt` or `.md` file. The shaped output is on the right. Nothing leaves your browser.

If GitHub Pages is enabled for this repo, the same page is at https://andrewsoonqn.github.io/codeshape-open/.

### CLI

Needs Node.js. From this folder:

```bash
cat essay.txt | ./codeshape
./codeshape --width narrow notes.md
./codeshape -w 76 --color --numbers article.txt
```

Or: `node cli.mjs [options] [file]`.

Options:

- `-w` / `--width`: `40`, `56`, `76`, or `narrow` / `normal` / `wide` (default 56)
- `-n` / `--numbers`: prefix each line with a line number
- `--color`: ANSI colors in the terminal
- `--html`: print highlighted HTML
- `-h` / `--help`

## Attribution

Inspired by codeshape (https://codeshape.vercel.app/) by Josh Oynick (@oynickj). This is an independent open-source reimplementation and is not affiliated.

## License

The code in this repository is under the MIT License, Copyright (c) 2026 Andrew Soon. See `LICENSE`.

The Geist and Geist Mono fonts in `fonts/` are by Vercel (the Geist Project Authors) and are licensed under the SIL Open Font License 1.1. See `fonts/OFL.txt`.

**If this helps you read, please star the repo.**
