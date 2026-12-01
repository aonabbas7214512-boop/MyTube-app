export interface AnsiSpan {
  text: string;
  className: string;
}

const ANSI_FG_MAP: Record<number, string> = {
  30: "text-slate-500",
  31: "text-rose-400",
  32: "text-emerald-400",
  33: "text-amber-300",
  34: "text-sky-400",
  35: "text-violet-400",
  36: "text-cyan-300",
  37: "text-slate-200",
  90: "text-slate-400",
  91: "text-rose-300",
  92: "text-emerald-300",
  93: "text-amber-200",
  94: "text-sky-300",
  95: "text-violet-300",
  96: "text-cyan-200",
  97: "text-white",
};

const ANSI_SGR_REGEX = /\u001b\[([0-9;]*)m/g;

export function stripAnsiCodes(input: string): string {
  return input.replace(ANSI_SGR_REGEX, "");
}

export function parseAnsiSegments(
  input: string,
  defaultClass = "text-emerald-300",
): AnsiSpan[] {
  if (!input) return [];

  const spans: AnsiSpan[] = [];
  let fgClass = defaultClass;
  let bold = false;
  let dim = false;
  let underline = false;
  let lastIndex = 0;

  const buildClass = () =>
    [
      fgClass,
      bold ? "font-semibold" : "",
      dim ? "opacity-75" : "",
      underline ? "underline" : "",
    ]
      .filter(Boolean)
      .join(" ");

  ANSI_SGR_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null = ANSI_SGR_REGEX.exec(input);
  while (match !== null) {
    if (match.index > lastIndex) {
      spans.push({
        text: input.slice(lastIndex, match.index),
        className: buildClass(),
      });
    }

    const codes = (match[1] || "0")
      .split(";")
      .map((s) => Number.parseInt(s || "0", 10))
      .filter((n) => !Number.isNaN(n));

    for (const code of codes) {
      if (code === 0) {
        fgClass = defaultClass;
        bold = false;
        dim = false;
        underline = false;
      } else if (code === 1) {
        bold = true;
      } else if (code === 2) {
        dim = true;
      } else if (code === 4) {
        underline = true;
      } else if (code === 22) {
        bold = false;
        dim = false;
      } else if (code === 24) {
        underline = false;
      } else if (code === 39) {
        fgClass = defaultClass;
      } else if (ANSI_FG_MAP[code]) {
        fgClass = ANSI_FG_MAP[code];
      }
    }

    lastIndex = match.index + match[0].length;
    match = ANSI_SGR_REGEX.exec(input);
  }

  if (lastIndex < input.length) {
    spans.push({
      text: input.slice(lastIndex),
      className: buildClass(),
    });
  }

  return spans;
}
