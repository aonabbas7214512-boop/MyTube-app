import type { CodeLanguage } from "@/lib/codeRunner";

export interface CodeCompletionItem {
  label: string;
  detail: string;
  kind: "snippet" | "tag" | "keyword";
  insertText: string;
  aliases?: string[];
}

const CURSOR_TOKEN = "$CURSOR";

const HTML5_BOILERPLATE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Document</title>
  <style>
    body {
      margin: 0;
      padding: 24px;
      background: #0f111a;
      color: #f4f4f6;
      font-family: system-ui, sans-serif;
    }
  </style>
</head>
<body>
  $CURSOR
</body>
</html>`;

export const LANGUAGE_COMPLETIONS: Record<CodeLanguage, CodeCompletionItem[]> = {
  web: [
    {
      label: "!",
      detail: "HTML5 Boilerplate",
      kind: "snippet",
      insertText: HTML5_BOILERPLATE,
      aliases: ["html5", "boilerplate"],
    },
    { label: "h1", detail: "Heading 1 tag", kind: "tag", insertText: "<h1>$CURSOR</h1>" },
    { label: "div", detail: "Container div", kind: "tag", insertText: "<div>$CURSOR</div>" },
    { label: "p", detail: "Paragraph tag", kind: "tag", insertText: "<p>$CURSOR</p>" },
    {
      label: "button",
      detail: "Button element",
      kind: "tag",
      insertText: '<button type="button">$CURSOR</button>',
    },
    {
      label: "script",
      detail: "JavaScript block",
      kind: "tag",
      insertText: "<script>\n  $CURSOR\n</script>",
    },
    {
      label: "style",
      detail: "CSS style block",
      kind: "tag",
      insertText: "<style>\n  $CURSOR\n</style>",
    },
    {
      label: "a",
      detail: "Anchor link",
      kind: "tag",
      insertText: '<a href="$CURSOR">Link</a>',
    },
    { label: "ul", detail: "Unordered list", kind: "tag", insertText: "<ul>\n  <li>$CURSOR</li>\n</ul>" },
    { label: "li", detail: "List item", kind: "tag", insertText: "<li>$CURSOR</li>" },
    {
      label: "input",
      detail: "Input field",
      kind: "tag",
      insertText: '<input type="text" placeholder="$CURSOR" />',
    },
    {
      label: "section",
      detail: "Section block",
      kind: "tag",
      insertText: "<section>\n  $CURSOR\n</section>",
    },
    {
      label: "console.log",
      detail: "Log to console",
      kind: "snippet",
      insertText: "console.log($CURSOR);",
    },
    {
      label: "document.querySelector",
      detail: "Select DOM element",
      kind: "snippet",
      insertText: 'document.querySelector("$CURSOR")',
    },
    {
      label: "addEventListener",
      detail: "Attach DOM event listener",
      kind: "snippet",
      insertText: 'addEventListener("click", () => {\n  $CURSOR\n});',
    },
  ],
  javascript: [
    {
      label: "console.log",
      detail: "Print to console",
      kind: "snippet",
      insertText: "console.log($CURSOR);",
      aliases: ["log", "clg"],
    },
    {
      label: "function",
      detail: "Function declaration",
      kind: "keyword",
      insertText: "function name($CURSOR) {\n  \n}",
      aliases: ["fn"],
    },
    {
      label: "const",
      detail: "Constant variable",
      kind: "keyword",
      insertText: "const $CURSOR = ;",
    },
    {
      label: "async/await",
      detail: "Async function block",
      kind: "snippet",
      insertText: "async function run() {\n  const res = await $CURSOR;\n  return res;\n}",
      aliases: ["async", "await"],
    },
    {
      label: "fetch",
      detail: "Fetch JSON data",
      kind: "snippet",
      insertText:
        'const res = await fetch("$CURSOR");\nconst data = await res.json();',
    },
    {
      label: "useState",
      detail: "React state hook",
      kind: "snippet",
      insertText: "const [state, setState] = useState($CURSOR);",
    },
    {
      label: "map",
      detail: "Array map transform",
      kind: "snippet",
      insertText: ".map((item) => $CURSOR)",
    },
    {
      label: "filter",
      detail: "Array filter predicate",
      kind: "snippet",
      insertText: ".filter((item) => $CURSOR)",
    },
    {
      label: "setTimeout",
      detail: "Timer callback",
      kind: "snippet",
      insertText: "setTimeout(() => {\n  $CURSOR\n}, 1000);",
    },
  ],
  typescript: [
    {
      label: "console.log",
      detail: "Print to console",
      kind: "snippet",
      insertText: "console.log($CURSOR);",
      aliases: ["log", "clg"],
    },
    {
      label: "interface",
      detail: "TypeScript interface",
      kind: "keyword",
      insertText: "interface Item {\n  id: string;\n  $CURSOR\n}",
    },
    {
      label: "type",
      detail: "Type alias",
      kind: "keyword",
      insertText: "type Result = $CURSOR;",
    },
    {
      label: "function",
      detail: "Typed function",
      kind: "keyword",
      insertText: "function compute(value: number): number {\n  return $CURSOR;\n}",
      aliases: ["fn"],
    },
    {
      label: "const",
      detail: "Typed constant",
      kind: "keyword",
      insertText: "const $CURSOR: string = \"\";",
    },
    {
      label: "async/await",
      detail: "Typed async function",
      kind: "snippet",
      insertText:
        "async function fetchData(): Promise<void> {\n  const res = await $CURSOR;\n}",
      aliases: ["async", "await"],
    },
    {
      label: "fetch",
      detail: "Fetch API call",
      kind: "snippet",
      insertText:
        'const res = await fetch("$CURSOR");\nconst data: unknown = await res.json();',
    },
    {
      label: "useState",
      detail: "Typed React useState",
      kind: "snippet",
      insertText: "const [value, setValue] = useState<string>($CURSOR);",
    },
  ],
  python: [
    {
      label: "def",
      detail: "Define function",
      kind: "keyword",
      insertText: "def solve($CURSOR):\n    pass",
    },
    {
      label: "class",
      detail: "Define class",
      kind: "keyword",
      insertText: "class MyClass:\n    def __init__(self):\n        $CURSOR",
    },
    {
      label: "for",
      detail: "For loop",
      kind: "keyword",
      insertText: "for item in $CURSOR:\n    print(item)",
    },
    {
      label: 'if __name__ == "__main__":',
      detail: "Main entry guard",
      kind: "snippet",
      insertText: 'if __name__ == "__main__":\n    $CURSOR',
      aliases: ["ifmain", "main", "__main__"],
    },
    {
      label: "print()",
      detail: "Print output",
      kind: "snippet",
      insertText: "print($CURSOR)",
      aliases: ["print"],
    },
    {
      label: "import",
      detail: "Import module",
      kind: "keyword",
      insertText: "import $CURSOR",
    },
    {
      label: "with open",
      detail: "Context file reader",
      kind: "snippet",
      insertText: 'with open("$CURSOR", "r") as f:\n    data = f.read()',
    },
  ],
  cpp: [
    {
      label: "#include <iostream>",
      detail: "Standard I/O header",
      kind: "snippet",
      insertText: "#include <iostream>$CURSOR",
      aliases: ["include", "#include", "iostream"],
    },
    {
      label: "#include <vector>",
      detail: "Vector container header",
      kind: "snippet",
      insertText: "#include <vector>$CURSOR",
      aliases: ["include", "#include", "vector"],
    },
    {
      label: "int main()",
      detail: "Program entry point",
      kind: "snippet",
      insertText: "int main() {\n    $CURSOR\n    return 0;\n}",
      aliases: ["main"],
    },
    {
      label: "std::vector",
      detail: "Dynamic array container",
      kind: "snippet",
      insertText: "std::vector<int> $CURSOR = {};",
      aliases: ["vector", "std"],
    },
    {
      label: "std::cout",
      detail: "Console output stream",
      kind: "snippet",
      insertText: 'std::cout << $CURSOR << std::endl;',
      aliases: ["cout", "std"],
    },
    {
      label: "for",
      detail: "Range-based for loop",
      kind: "keyword",
      insertText: "for (const auto& item : $CURSOR) {\n    \n}",
    },
  ],
  php: [
    {
      label: "<?php",
      detail: "PHP opening tag",
      kind: "snippet",
      insertText: "<?php\n$CURSOR",
      aliases: ["php"],
    },
    {
      label: "function",
      detail: "PHP function",
      kind: "keyword",
      insertText: "function handle($CURSOR) {\n    return null;\n}",
      aliases: ["fn"],
    },
    {
      label: "class",
      detail: "PHP class",
      kind: "keyword",
      insertText: "class Service {\n    public function __construct() {\n        $CURSOR\n    }\n}",
    },
    {
      label: "echo",
      detail: "Output text",
      kind: "keyword",
      insertText: 'echo $CURSOR . PHP_EOL;',
    },
    {
      label: "$_POST",
      detail: "HTTP POST superglobal",
      kind: "keyword",
      insertText: "$_POST['$CURSOR']",
      aliases: ["post", "$_"],
    },
    {
      label: "array",
      detail: "Associative array",
      kind: "keyword",
      insertText: "[\n    '$CURSOR' => 'value',\n]",
      aliases: ["arr"],
    },
    {
      label: "foreach",
      detail: "Iterate array items",
      kind: "keyword",
      insertText: "foreach ($items as $item) {\n    echo $CURSOR;\n}",
    },
  ],
};

export interface CompletionQueryResult {
  replaceStart: number;
  query: string;
  items: CodeCompletionItem[];
}

export function getCompletionMatches(
  language: CodeLanguage,
  code: string,
  cursorPos: number,
  forceOpen = false,
): CompletionQueryResult {
  const before = code.slice(0, cursorPos);
  const items = LANGUAGE_COMPLETIONS[language];

  // Match HTML standalone "!" trigger at line start / after whitespace
  if (language === "web" && /(?:^|\s)!$/.test(before)) {
    return {
      replaceStart: cursorPos - 1,
      query: "!",
      items: items.filter((item) => item.label === "!"),
    };
  }

  // Match prefix token including optional <, #, <?, $_, or dotted identifiers
  const tokenMatch = before.match(/(?:<\/?|#|\$\w*|<\?[\w]*|[a-zA-Z_][\w.:-]*)$/);
  const token = tokenMatch?.[0] ?? "";

  if (!token) {
    if (!forceOpen) {
      return { replaceStart: cursorPos, query: "", items: [] };
    }
    return { replaceStart: cursorPos, query: "", items: items.slice(0, 7) };
  }

  const normalized =
    language === "web" && token.startsWith("<") ? token.slice(1).toLowerCase() : token.toLowerCase();

  if (!normalized && !forceOpen) {
    return { replaceStart: cursorPos, query: "", items: [] };
  }

  const matched = items.filter((item) => {
    const labelLower = item.label.toLowerCase();
    if (labelLower.startsWith(normalized) || labelLower.includes(normalized)) {
      return true;
    }
    return item.aliases?.some((alias) => alias.toLowerCase().startsWith(normalized)) ?? false;
  });

  return {
    replaceStart: cursorPos - token.length,
    query: token,
    items: matched.slice(0, 7),
  };
}

export function applyCompletion(
  code: string,
  replaceStart: number,
  cursorPos: number,
  item: CodeCompletionItem,
): { nextCode: string; nextCursor: number } {
  const raw = item.insertText;
  const cursorOffset = raw.indexOf(CURSOR_TOKEN);
  const cleanInsert = raw.replace(CURSOR_TOKEN, "");
  const nextCode = `${code.slice(0, replaceStart)}${cleanInsert}${code.slice(cursorPos)}`;
  const nextCursor =
    cursorOffset >= 0 ? replaceStart + cursorOffset : replaceStart + cleanInsert.length;

  return { nextCode, nextCursor };
}
