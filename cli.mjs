#!/usr/bin/env node
import fs from "node:fs";
import { reshape, toPlain, toAnsi, toNumbered, DEFAULT_WIDTH, WIDTHS } from "./codeshape.mjs";

function usage(code = 0) {
  const text = `Usage: codeshape [options] [file]

Read prose from a file or stdin and print it reshaped like code.

Options:
  -w, --width N     Line width. 40, 56, 76, or any integer >= 24.
                    Aliases: narrow, normal, wide. Default: ${DEFAULT_WIDTH}
  -n, --numbers     Prefix each line with a line number
  --color           Color keywords, negations, names, numbers, and quotes
  --html            Print the highlighted HTML (one row per line)
  -h, --help        Show this help

Examples:
  cat essay.txt | codeshape
  codeshape --width narrow notes.md
  codeshape -w 76 --color article.txt
`;
  process.stdout.write(text);
  process.exit(code);
}

const args = process.argv.slice(2);
let width = DEFAULT_WIDTH;
let color = false;
let html = false;
let numbers = false;
const files = [];

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "-h" || a === "--help") usage(0);
  else if (a === "--color") color = true;
  else if (a === "--html") html = true;
  else if (a === "-n" || a === "--numbers") numbers = true;
  else if (a === "-w" || a === "--width") {
    const v = args[++i];
    if (v == null) usage(1);
    width = WIDTHS[v] || Number(v);
  } else if (a.startsWith("--width=")) width = WIDTHS[a.slice(8)] || Number(a.slice(8));
  else if (a.startsWith("-") && a !== "-") {
    process.stderr.write(`Unknown option: ${a}\n`);
    usage(1);
  } else files.push(a);
}

if (!Number.isFinite(width) || width < 8) {
  process.stderr.write("Width must be an integer >= 8.\n");
  process.exit(1);
}

let input = "";
if (!files.length || files[0] === "-") {
  input = fs.readFileSync(0, "utf8");
} else {
  input = fs.readFileSync(files[0], "utf8");
}

const model = reshape(input, width);
if (!model.rows.length) process.exit(0);

let out;
if (html) {
  out = model.rows
    .map((r, i) => `${i + 1}\t${"  ".repeat(r.indent)}${r.html}`)
    .join("\n");
} else if (numbers) {
  out = toNumbered(model.rows, { color });
} else if (color) {
  out = toAnsi(model.rows);
} else {
  out = toPlain(model.rows);
}
process.stdout.write(out + "\n");
