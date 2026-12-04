/**
 * codeshape-re: a clean reimplementation of the codeshape prose reshaper.
 * Rules were recovered from the public client-side app at codeshape.vercel.app
 * (Josh Oynick). This file is original code, not a paste of the site's script.
 */

const SUBORD = new Set(
  "because since although though while whereas unless until if when whenever which who whom whose where before after once".split(" ")
);
const COORD = new Set("and but or so yet nor".split(" "));
const ADVERB = new Set(
  "however therefore thus also instead otherwise meanwhile then still besides moreover furthermore anyway".split(" ")
);
const NEG = new Set(
  "not no never nor none nothing nobody nowhere cannot can't won't don't doesn't didn't isn't aren't wasn't weren't shouldn't wouldn't couldn't haven't hasn't hadn't without".split(" ")
);
const SOFT = new Set("that to of in on for with about from into by as than like".split(" "));
const ABBR = /(?:\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|st|jr|sr|inc|ltd|co|approx|fig|no|vol|u\.s|a\.m|p\.m|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.)$/i;

const LIST_RE = /^\s*(?:[-*•‣▪◦]|\d{1,3}[.)])\s+\S/;
const LIST_MARK_RE = /^\s*(?:[-*•‣▪◦]|\d{1,3}[.)])\s+/;
const NUM_MARK_RE = /^\s*(\d{1,3}[.)])/;

export const DEFAULT_WIDTH = 56;
export const WIDTHS = { narrow: 40, normal: 56, wide: 76 };

export function escapeHtml(s) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

/** Lowercase, normalize curly apostrophes, strip leading/trailing punctuation. */
export function bareWord(word) {
  return word
    .toLowerCase()
    .replace(/\u2019/g, "'")
    .replace(/^[^a-z]+|[^a-z']+$/g, "");
}

/**
 * Split a paragraph into sentences. A split happens after . ! ? or ellipsis,
 * plus any trailing quotes or brackets, when the next token starts with a
 * capital letter or a digit (optionally after an opening quote or bracket).
 * Abbreviations (Dr., e.g., U.S., 3:30 p.m.) and single-letter initials (J.)
 * do not end a sentence.
 */
export function splitSentences(text) {
  const parts = text.split(/(?<=[.!?\u2026]["\u201D\u2019')\]]*)\s+(?=["\u201C\u2018(\[]?[A-Z0-9])/);
  const out = [];
  for (const part of parts) {
    const prev = out[out.length - 1];
    if (out.length && (ABBR.test(prev) || /\b[A-Z]\.$/.test(prev))) out[out.length - 1] += " " + part;
    else out.push(part);
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

/**
 * Pull long parentheticals out as their own comment chunks.
 * Only the outermost balanced (...) pairs are candidates. If the text inside
 * the parens is shorter than 14 characters, it stays inline. Unmatched parens
 * stay as ordinary text. A leftover run of punctuation after a comment is
 * glued back onto the previous chunk.
 */
export function splitChunks(sentence) {
  const pairs = [];
  const stack = [];
  for (let i = 0; i < sentence.length; i++) {
    if (sentence[i] === "(") stack.push(i);
    else if (sentence[i] === ")" && stack.length) pairs.push([stack.pop(), i + 1]);
  }
  pairs.sort((a, b) => a[0] - b[0]);
  const groups = [];
  for (const pr of pairs) {
    if (!groups.length || pr[0] >= groups[groups.length - 1][1]) groups.push(pr);
  }
  const res = [];
  let last = 0;
  for (const [start, end] of groups) {
    if (end - start - 2 < 14) continue;
    const before = sentence.slice(last, start).trim();
    if (before) res.push({ text: before, comment: false });
    res.push({ text: sentence.slice(start, end), comment: true });
    last = end;
  }
  const rest = sentence.slice(last).trim();
  if (rest) res.push({ text: rest, comment: false });
  return res.flatMap((chunk, i) => {
    if (!chunk.comment && /^[.,;:!?]+$/.test(chunk.text) && i) {
      res[i - 1].text += chunk.text;
      return [];
    }
    return [chunk];
  });
}

/**
 * Break a chunk into clause segments with an indent depth (0-2).
 * A new segment starts before a joiner (because, and, however, ...) when the
 * current segment is long enough (24 chars for and/but/or/so/yet/nor, 14
 * otherwise) and at least 14 characters remain. Subordinators nest one level
 * deeper (capped at 2). Coordinators and sentence adverbs sit at level 1.
 * A comma, colon, semicolon, or dash can also start a new level-1 segment
 * once the current one is at least 18 characters and 12 remain.
 * A lone em/en dash is attached to the previous word as an em dash.
 * Trailing segments shorter than 10 characters are merged back.
 */
export function splitClauses(text) {
  const words = text.split(/\s+/).filter(Boolean);
  const segs = [];
  let cur = [];
  let curLen = 0;
  let depth = 0;
  let nextDepth = 0;
  const total = text.length;
  let consumed = 0;
  const flush = () => {
    if (!cur.length) return;
    segs.push({ text: cur.join(" "), depth });
    depth = nextDepth;
    cur = [];
    curLen = 0;
  };
  for (const word of words) {
    const b = bareWord(word);
    const remaining = total - consumed;
    const isJoiner = SUBORD.has(b) || COORD.has(b) || ADVERB.has(b);
    if (cur.length && isJoiner && curLen >= (COORD.has(b) ? 24 : 14) && remaining >= 14) {
      nextDepth = SUBORD.has(b) ? Math.min(Math.max(depth, 0) + 1, 2) : 1;
      flush();
    }
    cur.push(word);
    curLen += word.length + 1;
    consumed += word.length + 1;
    if (/[,;:]$|[—–]$/.test(word) && curLen >= 18 && total - consumed >= 12) {
      nextDepth = Math.max(depth, 1);
      flush();
    } else if (word === "—" || word === "–") {
      cur.pop();
      if (cur.length) cur[cur.length - 1] += " —";
      nextDepth = Math.max(depth, 1);
      flush();
    }
  }
  flush();
  for (let i = segs.length - 1; i > 0; i--) {
    if (segs[i].text.length < 10) {
      segs[i - 1].text += " " + segs[i].text;
      segs.splice(i, 1);
    }
  }
  return segs;
}

/**
 * Greedy word wrap. If the last few words of a line include a soft word
 * (that, to, of, in, ...), break before the rightmost one so the preposition
 * starts the next line. The first word of a line is never a break point.
 */
export function wrapLine(text, width) {
  if (text.length <= width) return [text];
  const words = text.split(" ");
  const lines = [];
  let line = [];
  for (const word of words) {
    if (line.length && (line.join(" ") + " " + word).length > width) {
      let cut = line.length;
      for (let k = line.length - 1; k >= Math.max(1, line.length - 3); k--) {
        if (SOFT.has(bareWord(line[k]))) {
          cut = k;
          break;
        }
      }
      lines.push(line.slice(0, cut).join(" "));
      line = line.slice(cut);
    }
    line.push(word);
  }
  if (line.length) lines.push(line.join(" "));
  return lines;
}

/**
 * Syntax-like highlighting. Binders (and, because, however) are keywords,
 * negations are flagged, mid-sentence Capitalized words are names, 2+ letter
 * ALLCAPS tokens are acronyms, numbers and quotes and URLs get their own
 * classes. The first real token of a sentence is not treated as a name.
 */
export function highlight(text, sentenceStart) {
  const RE =
    /(https?:\/\/[^\s)]+)|(\u201C[^\u201D]{1,240}\u201D|"[^"\n]{1,240}"|\u2018[^\u2019]{1,240}\u2019)|([$€£]?\d+(?:[.,:]\d+)*(?:%|k|K|m|M|bn|B|x|st|nd|rd|th|s)?)|([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9'\u2019\-]*\*?)|(\s+)|([^\sA-Za-zÀ-ÖØ-öø-ÿ0-9]+)/g;
  let html = "";
  let first = sentenceStart;
  let m;
  while ((m = RE.exec(text))) {
    const [tok, url, str, num, word, ws, punct] = m;
    if (url) html += `<span class="u">${escapeHtml(url)}</span>`;
    else if (str) html += `<span class="s">${escapeHtml(str)}</span>`;
    else if (num) html += `<span class="nu">${escapeHtml(num)}</span>`;
    else if (word) {
      const b = bareWord(word);
      let cls = "";
      if (NEG.has(b)) cls = "ng";
      else if (SUBORD.has(b) || COORD.has(b) || ADVERB.has(b)) cls = "k";
      else if (/^[A-Z]{2,}\*?$/.test(word.replace(/['\u2019]s$/, ""))) cls = "ac";
      else if (/^[A-Z][a-z]/.test(word) && !first && word !== "I") cls = "ty";
      html += cls ? `<span class="${cls}">${escapeHtml(word)}</span>` : escapeHtml(word);
    } else if (ws) html += ws;
    else if (punct) html += `<span class="p">${escapeHtml(punct)}</span>`;
    if (url || str || num || word) first = false;
  }
  return html;
}

function isListLine(line) {
  return LIST_RE.test(line);
}

function looksLikeHeading(text, group, groups, blocks) {
  if (group.kind === "md-h") return true;
  return (
    !group.cont &&
    groups.length === 1 &&
    group.kind === "prose" &&
    blocks.length > 1 &&
    text.length <= 70 &&
    !/[.!?,;:\u2026"\u201D)]$/.test(text) &&
    text.split(/\s+/).length <= 10
  );
}

/**
 * Turn a wall of prose into rows: { para, indent, html, plain, kind, sid }.
 * Also returns word/paragraph/sentence counts and the source text of each
 * sentence id, so a UI can jump between the input and the shaped lines.
 */
export function reshape(input, maxLen = DEFAULT_WIDTH) {
  const rows = [];
  const sidText = [];
  let para = -1;
  let sid = 0;
  const blocks = input
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  const add = (row) => rows.push(Object.assign({ sid }, row));
  const stats = {
    paragraphs: 0,
    sentences: 0,
    words: (input.match(/\S+/g) || []).length,
  };

  blocks.forEach((block) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const groups = [];
    const joinable = (prev) => prev.length >= 40 && !/[.!?:;\u2026"\u201D)\]]$/.test(prev);
    for (const line of lines) {
      const kind = isListLine(line) ? "list" : /^#{1,6}\s/.test(line) ? "md-h" : "prose";
      const g = groups[groups.length - 1];
      if (kind === "prose" && g && g.kind === "prose" && joinable(g.last)) {
        g.text += " " + line;
        g.last = line;
      } else if (kind === "list" && g && g.kind === "list") {
        g.items.push(line);
      } else {
        groups.push({
          kind,
          text: line,
          items: [line],
          last: line,
          cont: kind === "prose" && !!g && g.kind === "prose",
        });
      }
    }
    for (const g of groups) {
      if (!g.cont) {
        if (rows.length) add({ para: -1, indent: 0, html: "", plain: "", kind: "blank" });
        para++;
        stats.paragraphs++;
      }
      if (looksLikeHeading(g.text, g, groups, blocks)) {
        const t = g.text.replace(/^#{1,6}\s+/, "");
        sid++;
        sidText[sid] = t;
        add({
          para,
          indent: 0,
          kind: "heading",
          plain: "# " + t,
          html: `<span class="h"><span class="hash">#</span> ${escapeHtml(t)}</span>`,
        });
        continue;
      }
      if (g.kind === "list") {
        for (const raw of g.items) {
          const item = raw.replace(LIST_MARK_RE, "");
          const marker = (raw.match(NUM_MARK_RE) || [, "-"])[1];
          sid++;
          sidText[sid] = item;
          wrapLine(item, maxLen - 4).forEach((ln, i) =>
            add({
              para,
              indent: i ? 2 : 1,
              kind: "list",
              plain: (i ? "" : marker + " ") + ln,
              html: (i ? "" : `<span class="li">${escapeHtml(marker)}</span> `) + highlight(ln, i === 0),
            })
          );
          stats.sentences++;
        }
        continue;
      }
      for (const sentence of splitSentences(g.text)) {
        stats.sentences++;
        sid++;
        sidText[sid] = sentence;
        if (sentence.length <= maxLen) {
          add({ para, indent: 0, kind: "prose", plain: sentence, html: highlight(sentence, true) });
          continue;
        }
        let firstSeg = true;
        let lastDepth = 0;
        for (const ch of splitChunks(sentence)) {
          if (ch.comment) {
            const d = Math.min(lastDepth + 1, 3);
            wrapLine(ch.text, maxLen - d * 2).forEach((ln) =>
              add({ para, indent: d, kind: "comment", plain: ln, html: `<span class="c">${escapeHtml(ln)}</span>` })
            );
            continue;
          }
          for (const seg of splitClauses(ch.text)) {
            const d = firstSeg ? 0 : Math.max(1, seg.depth);
            wrapLine(seg.text, maxLen - d * 2).forEach((ln, i) =>
              add({
                para,
                indent: d + (i ? 1 : 0),
                kind: "prose",
                plain: ln,
                html: highlight(ln, firstSeg && i === 0),
              })
            );
            lastDepth = d;
            firstSeg = false;
          }
        }
      }
    }
  });
  return { rows, stats, sidText };
}

/** Map each sentence back onto character ranges in the original input. */
export function locateSpans(src, texts) {
  let norm = "";
  const map = [];
  let space = false;
  for (let i = 0; i < src.length; i++) {
    if (/\s/.test(src[i])) {
      if (!space && norm) {
        norm += " ";
        map.push(i);
      }
      space = true;
    } else {
      norm += src[i];
      map.push(i);
      space = false;
    }
  }
  const spans = [];
  let cur = 0;
  texts.forEach((t, sid) => {
    const n = (t || "").replace(/\s+/g, " ").trim();
    if (!n) return;
    let k = norm.indexOf(n, cur);
    let len = n.length;
    if (k < 0) {
      len = Math.min(24, n.length);
      k = norm.indexOf(n.slice(0, len), cur);
    }
    if (k < 0) return;
    spans[sid] = { start: map[k], end: map[Math.min(norm.length, k + len) - 1] + 1 };
    cur = k + len;
  });
  return spans;
}

export function toPlain(rows) {
  return rows.map((r) => "  ".repeat(r.indent) + r.plain).join("\n");
}

/** Light markdown cleanup used when opening a .md file. */
export function cleanMarkdown(t) {
  return t
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*([-*_])(\s*\1){2,}\s*$/gm, "");
}

const ANSI = {
  k: "\x1b[35m",
  ng: "\x1b[31m",
  s: "\x1b[32m",
  nu: "\x1b[33m",
  ty: "\x1b[34m",
  ac: "\x1b[1;34m",
  c: "\x1b[2;3m",
  p: "\x1b[2m",
  u: "\x1b[34;4m",
  h: "\x1b[1m",
  hash: "\x1b[35m",
  li: "\x1b[2m",
  reset: "\x1b[0m",
};

function htmlToAnsi(html) {
  return html
    .replace(/<span class="(\w+)">/g, (_, cls) => ANSI[cls] || "")
    .replace(/<\/span>/g, ANSI.reset)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

export function toAnsi(rows) {
  return rows
    .map((r) => "  ".repeat(r.indent) + (r.html ? htmlToAnsi(r.html) : r.plain))
    .join("\n");
}

export function toNumbered(rows, { color = false } = {}) {
  const width = String(Math.max(rows.length, 1)).length;
  return rows
    .map((r, i) => {
      const n = String(i + 1).padStart(width);
      const body = color && r.html ? htmlToAnsi(r.html) : r.plain;
      return `${n}  ${"  ".repeat(r.indent)}${body}`;
    })
    .join("\n");
}
