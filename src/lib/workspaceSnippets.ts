import type { WorkspaceExecutionLanguage } from "@/lib/codeRunner";

export interface CodeSnippetChip {
  id: string;
  label: string;
  code: string;
  cursorBackOffset?: number;
}

export interface LanguageBoilerplateConfig {
  id: WorkspaceExecutionLanguage;
  label: string;
  filename: string;
  starterCode: string;
  snippets: CodeSnippetChip[];
}

export const WORKSPACE_SNIPPET_CONFIG: Record<
  WorkspaceExecutionLanguage,
  LanguageBoilerplateConfig
> = {
  web: {
    id: "web",
    label: "HTML/JS",
    filename: "index.html",
    starterCode: `<!DOCTYPE html>
<html lang="en">
<head>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #0a0a0c;
      color: #f4f4f6;
      font-family: system-ui, sans-serif;
    }
    .card {
      padding: 20px 24px;
      border-radius: 14px;
      border: 1px solid rgba(0, 229, 255, 0.35);
      background: #121218;
      text-align: center;
    }
    button {
      margin-top: 10px;
      padding: 8px 16px;
      border: 0;
      border-radius: 8px;
      background: #00e5ff;
      color: #0a0a0c;
      font-weight: 700;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="card">
    <h2>Live DOM Preview</h2>
    <p id="status">Clicks: 0</p>
    <button id="btn">Tap Me</button>
  </div>
  <script>
    let count = 0;
    console.log("HTML/CSS/JS sandbox ready!");
    document.getElementById("btn").addEventListener("click", () => {
      count += 1;
      document.getElementById("status").textContent = "Clicks: " + count;
      console.log("Button clicked:", count);
    });
  </script>
</body>
</html>
`,
    snippets: [
      {
        id: "web-div",
        label: "div",
        code: `<div class="box">\n  \n</div>`,
      },
      {
        id: "web-btn",
        label: "button",
        code: `<button type="button" onclick="handleTap()">Click</button>`,
      },
      {
        id: "web-script",
        label: "script",
        code: `<script>\n  console.log("Ready");\n</script>`,
      },
      {
        id: "web-style",
        label: "style",
        code: `<style>\n  body { font-family: system-ui; }\n</style>`,
      },
      {
        id: "web-log",
        label: "console.log",
        code: `console.log();`,
        cursorBackOffset: 2,
      },
    ],
  },
  javascript: {
    id: "javascript",
    label: "JavaScript",
    filename: "main.js",
    starterCode: `// JavaScript Boilerplate: Array Methods, Destructuring & Class
class StudySession {
  constructor(topic, minutes) {
    this.topic = topic;
    this.minutes = minutes;
  }
}

const sessions = [
  new StudySession("Closures", 25),
  new StudySession("Async/Await", 35),
];

const total = sessions
  .map(({ minutes }) => minutes)
  .reduce((sum, m) => sum + m, 0);

console.log("Topics:", sessions.map((s) => s.topic).join(", "));
console.log("Total study minutes:", total);
`,
    snippets: [
      {
        id: "js-for",
        label: "for loop",
        code: `for (let i = 0; i < 5; i++) {\n  console.log(i);\n}`,
      },
      {
        id: "js-if",
        label: "if/else",
        code: `if (condition) {\n  \n} else {\n  \n}`,
      },
      {
        id: "js-fn",
        label: "function",
        code: `function solve(input) {\n  return input;\n}`,
      },
      {
        id: "js-arrow",
        label: "arrow fn",
        code: `const handler = (item) => {\n  return item;\n};`,
      },
      {
        id: "js-async",
        label: "async/await",
        code: `async function fetchData(url) {\n  const res = await fetch(url);\n  return res.json();\n}`,
      },
      {
        id: "js-map",
        label: "map/reduce",
        code: `const result = items.map((x) => x * 2).filter((x) => x > 0);`,
      },
      {
        id: "js-class",
        label: "class",
        code: `class Item {\n  constructor(name) {\n    this.name = name;\n  }\n}`,
      },
      {
        id: "js-try",
        label: "try/catch",
        code: `try {\n  \n} catch (err) {\n  console.error(err);\n}`,
      },
      {
        id: "js-log",
        label: "console.log",
        code: `console.log();`,
        cursorBackOffset: 2,
      },
    ],
  },
  typescript: {
    id: "typescript",
    label: "TypeScript",
    filename: "main.ts",
    starterCode: `// TypeScript Boilerplate: Interfaces, Generics & Destructuring
interface LessonMetric {
  topic: string;
  minutes: number;
}

const wrap = <T,>(items: T[]): { count: number; items: T[] } => ({
  count: items.length,
  items,
});

const lessons: LessonMetric[] = [
  { topic: "Types & Unions", minutes: 20 },
  { topic: "Generics", minutes: 30 },
];

const { count, items } = wrap(lessons);
const totalMins = items.reduce((acc, item) => acc + item.minutes, 0);
console.log(\`Completed \${count} TypeScript lessons (\${totalMins} mins)\`);
`,
    snippets: [
      {
        id: "ts-for",
        label: "for loop",
        code: `for (const item of items) {\n  console.log(item);\n}`,
      },
      {
        id: "ts-if",
        label: "if/else",
        code: `if (condition) {\n  \n} else {\n  \n}`,
      },
      {
        id: "ts-fn",
        label: "function",
        code: `function compute(value: number): number {\n  return value;\n}`,
      },
      {
        id: "ts-iface",
        label: "interface",
        code: `interface UserModel {\n  id: string;\n  name: string;\n}`,
      },
      {
        id: "ts-arrow",
        label: "arrow fn",
        code: `const transform = (val: string): string => val.trim();`,
      },
      {
        id: "ts-async",
        label: "async/await",
        code: `async function loadJson<T>(url: string): Promise<T> {\n  const res = await fetch(url);\n  return (await res.json()) as T;\n}`,
      },
      {
        id: "ts-try",
        label: "try/catch",
        code: `try {\n  \n} catch (error: unknown) {\n  console.error(error);\n}`,
      },
      {
        id: "ts-class",
        label: "class",
        code: `class Service {\n  constructor(private readonly name: string) {}\n}`,
      },
      {
        id: "ts-log",
        label: "console.log",
        code: `console.log();`,
        cursorBackOffset: 2,
      },
    ],
  },
  python: {
    id: "python",
    label: "Python",
    filename: "main.py",
    starterCode: `# Python Boilerplate: Class, Comprehension, Functions & Try/Except
class Tracker:
    def __init__(self, topic: str):
        self.topic = topic

    def summary(self, nums: list[int]) -> str:
        squares = [n * n for n in nums]
        return f"{self.topic}: {squares}"

def main() -> None:
    try:
        tracker = Tracker("Python Squares")
        print(tracker.summary([1, 2, 3, 4, 5]))
    except Exception as exc:
        print("Error:", exc)

if __name__ == "__main__":
    main()
`,
    snippets: [
      {
        id: "py-for",
        label: "for loop",
        code: `for i in range(5):\n  print(i)`,
      },
      {
        id: "py-if",
        label: "if/else",
        code: `if condition:\n  pass\nelse:\n  pass`,
      },
      {
        id: "py-fn",
        label: "function",
        code: `def solve(x):\n  return x`,
      },
      {
        id: "py-class",
        label: "class",
        code: `class Solution:\n  def __init__(self, value):\n    self.value = value`,
      },
      {
        id: "py-try",
        label: "try/except",
        code: `try:\n  pass\nexcept Exception as e:\n  print(e)`,
      },
      {
        id: "py-comp",
        label: "list comp",
        code: `result = [x * 2 for x in range(5)]`,
      },
      {
        id: "py-print",
        label: "print()",
        code: `print()`,
        cursorBackOffset: 1,
      },
    ],
  },
  php: {
    id: "php",
    label: "PHP",
    filename: "main.php",
    starterCode: `<?php
// PHP CLI Boilerplate: Functions, Associative Arrays & Class OOP
class CourseTrack {
    public function __construct(public string $name) {}
}

function formatSummary(CourseTrack $track, array $metrics): string {
    return $track->name . " -> " . $metrics["lessons"] . " lessons";
}

$track = new CourseTrack("PHP Backend");
$metrics = ["lessons" => 12, "level" => "Pro"];
echo formatSummary($track, $metrics) . PHP_EOL;
`,
    snippets: [
      {
        id: "php-for",
        label: "for loop",
        code: `foreach ($items as $key => $value) {\n  echo $key . ": " . $value . PHP_EOL;\n}`,
      },
      {
        id: "php-if",
        label: "if/else",
        code: `if ($condition) {\n  \n} else {\n  \n}`,
      },
      {
        id: "php-fn",
        label: "function",
        code: `function calculate($a, $b) {\n  return $a + $b;\n}`,
      },
      {
        id: "php-class",
        label: "class",
        code: `class Service {\n  public function run(): void {\n    echo "Running" . PHP_EOL;\n  }\n}`,
      },
      {
        id: "php-arr",
        label: "assoc array",
        code: `$data = ["key" => "value", "count" => 1];`,
      },
      {
        id: "php-try",
        label: "try/catch",
        code: `try {\n  \n} catch (Throwable $e) {\n  echo $e->getMessage() . PHP_EOL;\n}`,
      },
      {
        id: "php-echo",
        label: "echo",
        code: `echo "" . PHP_EOL;`,
        cursorBackOffset: 11,
      },
    ],
  },
  cpp: {
    id: "cpp",
    label: "C++",
    filename: "main.cpp",
    starterCode: `// C++ Boilerplate: Fast I/O, Vectors & Structured main()
#include <iostream>
#include <vector>

int sumVector(const std::vector<int>& nums) {
  int total = 0;
  for (int n : nums) {
    total += n;
  }
  return total;
}

int main() {
  std::ios::sync_with_stdio(false);
  std::cin.tie(nullptr);

  std::vector<int> values = {2, 4, 6, 8, 10};
  std::cout << "C++ Vector Sum: " << sumVector(values) << "\\n";
  return 0;
}
`,
    snippets: [
      {
        id: "cpp-for",
        label: "for loop",
        code: `for (int i = 0; i < n; ++i) {\n  \n}`,
      },
      {
        id: "cpp-if",
        label: "if/else",
        code: `if (condition) {\n  \n} else {\n  \n}`,
      },
      {
        id: "cpp-fn",
        label: "function",
        code: `int solve(int x) {\n  return x;\n}`,
      },
      {
        id: "cpp-vec",
        label: "vector",
        code: `std::vector<int> arr = {1, 2, 3};`,
      },
      {
        id: "cpp-class",
        label: "class",
        code: `class Node {\npublic:\n  int val = 0;\n};`,
      },
      {
        id: "cpp-try",
        label: "try/catch",
        code: `try {\n  \n} catch (const std::exception& e) {\n  std::cerr << e.what() << "\\n";\n}`,
      },
      {
        id: "cpp-cout",
        label: "cout <<",
        code: `std::cout << "" << "\\n";`,
        cursorBackOffset: 10,
      },
    ],
  },
  java: {
    id: "java",
    label: "Java",
    filename: "Main.java",
    starterCode: `// Java Boilerplate: Main Class, Helper Blueprint & Scanner-ready Imports
import java.util.*;

public class Main {
  static String formatMessage(String name, int score) {
    return "Hello " + name + " | Score: " + score;
  }

  public static void main(String[] args) {
    // Scanner sc = new Scanner(System.in);
    List<Integer> nums = Arrays.asList(10, 20, 30);
    int sum = 0;
    for (int n : nums) {
      sum += n;
    }
    System.out.println(formatMessage("MyTube", sum));
  }
}
`,
    snippets: [
      {
        id: "java-for",
        label: "for loop",
        code: `for (int i = 0; i < 5; i++) {\n  System.out.println(i);\n}`,
      },
      {
        id: "java-if",
        label: "if/else",
        code: `if (condition) {\n  \n} else {\n  \n}`,
      },
      {
        id: "java-fn",
        label: "function",
        code: `static int helper(int x) {\n  return x;\n}`,
      },
      {
        id: "java-class",
        label: "class",
        code: `static class Item {\n  String name;\n  Item(String name) { this.name = name; }\n}`,
      },
      {
        id: "java-scanner",
        label: "Scanner",
        code: `Scanner sc = new Scanner(System.in);\nString line = sc.nextLine();`,
      },
      {
        id: "java-try",
        label: "try/catch",
        code: `try {\n  \n} catch (Exception e) {\n  System.err.println(e.getMessage());\n}`,
      },
      {
        id: "java-print",
        label: "println",
        code: `System.out.println();`,
        cursorBackOffset: 2,
      },
    ],
  },
  go: {
    id: "go",
    label: "Go",
    filename: "main.go",
    starterCode: `// Go Boilerplate: Package Main, Struct, Slice Iteration & Channel
package main

import "fmt"

type Lesson struct {
	Title string
	Mins  int
}

func main() {
	lessons := []Lesson{
		{Title: "Goroutines", Mins: 18},
		{Title: "Channels", Mins: 22},
	}

	total := 0
	for _, item := range lessons {
		total += item.Mins
	}
	fmt.Printf("Go Track: %d lessons (%d mins)\\n", len(lessons), total)
}
`,
    snippets: [
      {
        id: "go-for",
        label: "for loop",
        code: `for i, val := range items {\n\tfmt.Println(i, val)\n}`,
      },
      {
        id: "go-if",
        label: "if/else",
        code: `if err != nil {\n\tfmt.Println(err)\n} else {\n\t\n}`,
      },
      {
        id: "go-fn",
        label: "function",
        code: `func compute(x int) int {\n\treturn x\n}`,
      },
      {
        id: "go-struct",
        label: "struct",
        code: `type Record struct {\n\tID   int\n\tName string\n}`,
      },
      {
        id: "go-goroutine",
        label: "goroutine",
        code: `ch := make(chan string, 1)\ngo func() {\n\tch <- "done"\n}()\nfmt.Println(<-ch)`,
      },
      {
        id: "go-print",
        label: "fmt.Println",
        code: `fmt.Println()`,
        cursorBackOffset: 1,
      },
    ],
  },
  rust: {
    id: "rust",
    label: "Rust",
    filename: "main.rs",
    starterCode: `// Rust Boilerplate: Mutable Variables, Vec Iteration & Match
fn main() {
    let items = vec![10, 20, 30];
    let mut total = 0;

    for val in &items {
        total += val;
    }

    let tier = match total {
        0..=30 => "Starter",
        _ => "Mastery",
    };

    println!("Rust Vec Sum: {} ({})", total, tier);
}
`,
    snippets: [
      {
        id: "rs-for",
        label: "for loop",
        code: `for i in 0..5 {\n    println!("{}", i);\n}`,
      },
      {
        id: "rs-if",
        label: "if/else",
        code: `if condition {\n    \n} else {\n    \n}`,
      },
      {
        id: "rs-fn",
        label: "function",
        code: `fn solve(x: i32) -> i32 {\n    x\n}`,
      },
      {
        id: "rs-match",
        label: "match",
        code: `match value {\n    0 => println!("zero"),\n    _ => println!("other"),\n}`,
      },
      {
        id: "rs-struct",
        label: "struct",
        code: `struct Task {\n    title: String,\n    done: bool,\n}`,
      },
      {
        id: "rs-print",
        label: "println!",
        code: `println!("{}");`,
        cursorBackOffset: 3,
      },
    ],
  },
};
