/**
 * Lightweight, zero-dependency in-browser TypeScript-to-JavaScript type stripper.
 * Preserves comments, strings, template literals, ternary expressions, switch cases,
 * and object literals while stripping type annotations so code runs in a Web Worker.
 */

const REGEX_PRECEDING_CHARS = new Set([
  "(",
  "[",
  "{",
  ",",
  ";",
  ":",
  "=",
  "!",
  "&",
  "|",
  "?",
  "+",
  "-",
  "*",
  "%",
  "<",
  ">",
  "~",
  "^",
  "/",
]);

const NON_FUNC_PARENS = new Set(["if", "for", "while", "switch", "with"]);
const REGEX_PRECEDING_WORDS = new Set([
  "return",
  "typeof",
  "instanceof",
  "in",
  "of",
  "delete",
  "void",
  "throw",
  "case",
  "else",
  "yield",
  "await",
  "new",
]);

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_$]/.test(ch);
}

function isIdentPart(ch: string): boolean {
  return /[A-Za-z0-9_$]/.test(ch);
}

function skipWhitespaceAndComments(src: string, idx: number): number {
  let i = idx;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === "/" && src[i + 1] === "/") {
      i += 2;
      while (i < src.length && src[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) {
        i += 1;
      }
      i += 2;
      continue;
    }
    break;
  }
  return i;
}

function skipString(src: string, idx: number): number {
  const quote = src[idx];
  let i = idx + 1;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === quote) {
      return i + 1;
    }
    i += 1;
  }
  return i;
}

function skipBalanced(
  src: string,
  idx: number,
  openCh: string,
  closeCh: string,
): number {
  let depth = 0;
  let i = idx;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '"' || ch === "'") {
      i = skipString(src, i);
      continue;
    }
    if (ch === "`") {
      i = skipTemplate(src, i);
      continue;
    }
    if (ch === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }
    if (ch === openCh) {
      depth += 1;
    } else if (ch === closeCh) {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
    i += 1;
  }
  return i;
}

function skipTemplate(src: string, idx: number): number {
  let i = idx + 1;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === "`") return i + 1;
    if (ch === "$" && src[i + 1] === "{") {
      i = skipBalanced(src, i + 1, "{", "}");
      continue;
    }
    i += 1;
  }
  return i;
}

function skipTypeExpression(
  src: string,
  idx: number,
  stopChars: Set<string>,
  stopBeforeArrowOrBrace = false,
): number {
  let i = idx;
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let angleDepth = 0;

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      if (
        stopChars.has("\n") &&
        ch === "\n" &&
        parenDepth === 0 &&
        bracketDepth === 0 &&
        braceDepth === 0 &&
        angleDepth === 0
      ) {
        return i;
      }
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      i = skipString(src, i);
      continue;
    }
    if (ch === "`") {
      i = skipTemplate(src, i);
      continue;
    }
    if (ch === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }

    // Handle `=>` inside function return/type annotations vs arrow function body
    if (
      ch === "=" &&
      src[i + 1] === ">" &&
      parenDepth === 0 &&
      bracketDepth === 0 &&
      braceDepth === 0 &&
      angleDepth === 0
    ) {
      if (stopBeforeArrowOrBrace) {
        // Distinguish function-type arrow `(x: T) => R` vs arrow-function `=>`
        // A function type in return type would have started with `(` right after `:`
        return i;
      }
      i += 2;
      continue;
    }

    if (
      parenDepth === 0 &&
      bracketDepth === 0 &&
      braceDepth === 0 &&
      angleDepth === 0 &&
      stopChars.has(ch)
    ) {
      return i;
    }

    if (ch === "(") parenDepth += 1;
    else if (ch === ")" && parenDepth > 0) parenDepth -= 1;
    else if (ch === "[") bracketDepth += 1;
    else if (ch === "]" && bracketDepth > 0) bracketDepth -= 1;
    else if (ch === "{") braceDepth += 1;
    else if (ch === "}" && braceDepth > 0) braceDepth -= 1;
    else if (ch === "<") angleDepth += 1;
    else if (ch === ">" && angleDepth > 0) angleDepth -= 1;

    i += 1;
  }
  return i;
}

function trySkipGenericArgs(src: string, ltIdx: number): number | null {
  if (src[ltIdx] !== "<") return null;
  let depth = 0;
  let i = ltIdx;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '"' || ch === "'") {
      i = skipString(src, i);
      continue;
    }
    if (ch === "`") {
      i = skipTemplate(src, i);
      continue;
    }
    if (ch === ";") return null;
    if (ch === "<") {
      depth += 1;
    } else if (ch === ">") {
      // Skip `=>` inside generic type constraints or function types
      if (i > 0 && src[i - 1] === "=") {
        i += 1;
        continue;
      }
      depth -= 1;
      if (depth === 0) {
        const after = skipWhitespaceAndComments(src, i + 1);
        const nextCh = src[after];
        if (nextCh === "(" || nextCh === "{") {
          return i + 1;
        }
        if (src.slice(after, after + 10).startsWith("implements")) {
          return i + 1;
        }
        if (src.slice(after, after + 7).startsWith("extends")) {
          return i + 1;
        }
        return null;
      }
    }
    i += 1;
  }
  return null;
}

function isReturnTypeFollowedByBody(src: string, colonIdx: number): number | null {
  const afterColon = skipWhitespaceAndComments(src, colonIdx + 1);
  // Special case: return type is an inline object type `{ ... } =>` or `{ ... } {`
  if (src[afterColon] === "{") {
    const afterObj = skipBalanced(src, afterColon, "{", "}");
    const nextWs = skipWhitespaceAndComments(src, afterObj);
    if (src.slice(nextWs, nextWs + 2) === "=>" || src[nextWs] === "{") {
      return afterObj;
    }
  }
  const endIdx = skipTypeExpression(src, afterColon, new Set(["{", ";"]), true);
  if (src.slice(endIdx, endIdx + 2) === "=>" || src[endIdx] === "{") {
    return endIdx;
  }
  return null;
}

function looksLikeFunctionParams(src: string, openParenIdx: number, prevWord: string): boolean {
  if (NON_FUNC_PARENS.has(prevWord)) return false;
  if (prevWord === "function" || prevWord === "catch") return true;

  const afterParen = skipBalanced(src, openParenIdx, "(", ")");
  const nextIdx = skipWhitespaceAndComments(src, afterParen);
  if (src.slice(nextIdx, nextIdx + 2) === "=>") return true;
  if (src[nextIdx] === "{") return true;
  if (src[nextIdx] === ":") {
    return isReturnTypeFollowedByBody(src, nextIdx) !== null;
  }
  return false;
}

export function stripTypeScriptTypes(source: string): string {
  const out: string[] = [];
  let i = 0;
  let lastWord = "";
  let prevSignificantChar = "";
  let pendingVarDecl = false;
  let pendingClassHeader = false;
  const braceStack: Array<{ isClass: boolean }> = [];
  const paramParenStack: Array<{ isParamList: boolean; depthAtEntry: number }> = [];
  let parenDepth = 0;

  while (i < source.length) {
    const ch = source[i];

    // Comments
    if (ch === "/" && source[i + 1] === "/") {
      const start = i;
      while (i < source.length && source[i] !== "\n") i += 1;
      out.push(source.slice(start, i));
      continue;
    }
    if (ch === "/" && source[i + 1] === "*") {
      const start = i;
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) i += 1;
      i = Math.min(source.length, i + 2);
      out.push(source.slice(start, i));
      continue;
    }

    // Strings & template literals
    if (ch === '"' || ch === "'") {
      const end = skipString(source, i);
      out.push(source.slice(i, end));
      i = end;
      lastWord = "";
      prevSignificantChar = ch;
      continue;
    }
    if (ch === "`") {
      let segStart = i;
      i += 1;
      while (i < source.length) {
        const tc = source[i];
        if (tc === "\\") {
          i += 2;
          continue;
        }
        if (tc === "`") {
          out.push(source.slice(segStart, i + 1));
          i += 1;
          segStart = i;
          break;
        }
        if (tc === "$" && source[i + 1] === "{") {
          const exprEnd = skipBalanced(source, i + 1, "{", "}");
          const inner = source.slice(i + 2, exprEnd - 1);
          out.push(source.slice(segStart, i + 2));
          out.push(stripTypeScriptTypes(inner));
          out.push("}");
          i = exprEnd;
          segStart = i;
          continue;
        }
        i += 1;
      }
      if (segStart < i) {
        out.push(source.slice(segStart, i));
      }
      lastWord = "";
      prevSignificantChar = "`";
      continue;
    }

    // Regex literal detection
    if (
      ch === "/" &&
      (prevSignificantChar === "" ||
        REGEX_PRECEDING_CHARS.has(prevSignificantChar) ||
        REGEX_PRECEDING_WORDS.has(lastWord))
    ) {
      const start = i;
      i += 1;
      let inClass = false;
      while (i < source.length && source[i] !== "\n") {
        if (source[i] === "\\") {
          i += 2;
          continue;
        }
        if (source[i] === "[") inClass = true;
        else if (source[i] === "]") inClass = false;
        else if (source[i] === "/" && !inClass) {
          i += 1;
          while (i < source.length && /[a-z]/i.test(source[i])) i += 1;
          break;
        }
        i += 1;
      }
      out.push(source.slice(start, i));
      lastWord = "";
      prevSignificantChar = "/";
      continue;
    }

    // Identifiers & TS keywords
    if (isIdentStart(ch)) {
      const start = i;
      while (i < source.length && isIdentPart(source[i])) i += 1;
      const word = source.slice(start, i);
      const isStmtStart =
        prevSignificantChar === "" ||
        prevSignificantChar === ";" ||
        prevSignificantChar === "}" ||
        prevSignificantChar === "{";

      // Strip `interface Name ... { ... }`
      if (
        word === "interface" &&
        (isStmtStart || lastWord === "export" || lastWord === "declare")
      ) {
        const braceIdx = source.indexOf("{", i);
        if (braceIdx !== -1) {
          const endBrace = skipBalanced(source, braceIdx, "{", "}");
          // Replace with matching newline count to keep line numbers stable
          const skipped = source.slice(start, endBrace);
          out.push(skipped.replace(/[^\n]/g, ""));
          i = endBrace;
          lastWord = "";
          prevSignificantChar = ";";
          continue;
        }
      }

      // Strip `type Name<...> = ...;`
      if (
        word === "type" &&
        (isStmtStart || lastWord === "export" || lastWord === "declare")
      ) {
        const afterWord = skipWhitespaceAndComments(source, i);
        if (isIdentStart(source[afterWord] ?? "")) {
          const endType = skipTypeExpression(
            source,
            afterWord,
            new Set([";", "\n"]),
          );
          const hasSemi = source[endType] === ";";
          const endPos = hasSemi ? endType + 1 : endType;
          out.push(source.slice(start, endPos).replace(/[^\n]/g, ""));
          i = endPos;
          lastWord = "";
          prevSignificantChar = ";";
          continue;
        }
      }

      // Strip `as Type` and `satisfies Type`
      if (
        (word === "as" || word === "satisfies") &&
        prevSignificantChar !== "."
      ) {
        const endCast = skipTypeExpression(
          source,
          skipWhitespaceAndComments(source, i),
          new Set([",", ";", ")", "]", "}", "\n"]),
        );
        i = endCast;
        lastWord = "";
        continue;
      }

      // Strip `implements Foo, Bar<T>` on classes
      if (word === "implements" && pendingClassHeader) {
        const braceIdx = skipTypeExpression(source, i, new Set(["{"]));
        i = braceIdx;
        lastWord = "";
        continue;
      }

      // Strip class/param accessibility modifiers
      const inClass = braceStack[braceStack.length - 1]?.isClass ?? false;
      const inParamList =
        paramParenStack[paramParenStack.length - 1]?.isParamList ?? false;
      if (
        (word === "public" ||
          word === "private" ||
          word === "protected" ||
          word === "readonly" ||
          word === "override" ||
          word === "abstract" ||
          word === "declare") &&
        (inClass || inParamList || isStmtStart)
      ) {
        const nextIdx = skipWhitespaceAndComments(source, i);
        if (
          isIdentStart(source[nextIdx] ?? "") ||
          source[nextIdx] === "[" ||
          source[nextIdx] === "{"
        ) {
          i = nextIdx;
          continue;
        }
      }

      if (word === "const" || word === "let" || word === "var") {
        pendingVarDecl = true;
      } else if (word === "class") {
        pendingClassHeader = true;
      }

      out.push(word);
      lastWord = word;
      prevSignificantChar = word[word.length - 1];
      continue;
    }

    // Track `(` parameter lists vs regular parens
    if (ch === "(") {
      parenDepth += 1;
      const isParamList = looksLikeFunctionParams(source, i, lastWord);
      paramParenStack.push({ isParamList, depthAtEntry: parenDepth });
      pendingVarDecl = false;
      out.push(ch);
      i += 1;
      lastWord = "";
      prevSignificantChar = "(";
      continue;
    }

    if (ch === ")") {
      const top = paramParenStack[paramParenStack.length - 1];
      const wasParamList =
        top && top.depthAtEntry === parenDepth ? top.isParamList : false;
      if (top && top.depthAtEntry === parenDepth) {
        paramParenStack.pop();
      }
      parenDepth = Math.max(0, parenDepth - 1);
      out.push(ch);
      i += 1;

      if (wasParamList) {
        const nextIdx = skipWhitespaceAndComments(source, i);
        if (source[nextIdx] === ":") {
          const endRet = isReturnTypeFollowedByBody(source, nextIdx);
          if (endRet !== null) {
            i = endRet;
          }
        }
      }
      lastWord = "";
      prevSignificantChar = ")";
      continue;
    }

    if (ch === "{") {
      braceStack.push({ isClass: pendingClassHeader });
      pendingClassHeader = false;
      pendingVarDecl = false;
      out.push(ch);
      i += 1;
      lastWord = "";
      prevSignificantChar = "{";
      continue;
    }

    if (ch === "}") {
      braceStack.pop();
      out.push(ch);
      i += 1;
      lastWord = "";
      prevSignificantChar = "}";
      continue;
    }

    // Strip generic `<T>` parameter/call lists
    if (ch === "<") {
      const genericEnd = trySkipGenericArgs(source, i);
      if (genericEnd !== null) {
        i = genericEnd;
        continue;
      }
    }

    // Strip optional parameter `?` before `:` or `,` or `)` in parameter lists / classes
    if (ch === "?") {
      const inParamList =
        paramParenStack[paramParenStack.length - 1]?.isParamList ?? false;
      const inClass = braceStack[braceStack.length - 1]?.isClass ?? false;
      if (inParamList || inClass) {
        const afterQ = skipWhitespaceAndComments(source, i + 1);
        const nextCh = source[afterQ];
        if (nextCh === ":" || nextCh === "," || nextCh === ")" || nextCh === "=") {
          i += 1;
          continue;
        }
      }
    }

    // Strip `: Type` in variable declarations, parameter lists, or class fields
    if (ch === ":") {
      const topParam = paramParenStack[paramParenStack.length - 1];
      const inTopParamList =
        Boolean(topParam?.isParamList) && topParam?.depthAtEntry === parenDepth;
      const inClassBody =
        Boolean(braceStack[braceStack.length - 1]?.isClass) && parenDepth === 0;

      if (inTopParamList) {
        const endIdx = skipTypeExpression(
          source,
          i + 1,
          new Set([",", ")", "="]),
        );
        i = endIdx;
        continue;
      }

      if (pendingVarDecl) {
        const endIdx = skipTypeExpression(
          source,
          i + 1,
          new Set(["=", ";", "\n"]),
        );
        pendingVarDecl = false;
        i = endIdx;
        continue;
      }

      if (inClassBody && (prevSignificantChar === ")" || isIdentPart(prevSignificantChar))) {
        const endIdx = skipTypeExpression(
          source,
          i + 1,
          new Set(["=", ";", "{", "\n"]),
        );
        i = endIdx;
        continue;
      }
    }

    // Strip postfix non-null assertions `foo!` / `arr[0]!`
    if (
      ch === "!" &&
      source[i + 1] !== "=" &&
      (prevSignificantChar === ")" ||
        prevSignificantChar === "]" ||
        isIdentPart(prevSignificantChar))
    ) {
      i += 1;
      continue;
    }

    if (ch === ";" || ch === "=") {
      pendingVarDecl = false;
    }

    out.push(ch);
    if (!/\s/.test(ch)) {
      lastWord = "";
      prevSignificantChar = ch;
    }
    i += 1;
  }

  return out.join("");
}
