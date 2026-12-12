# Interpreters, compilers and Lumen

Page: `site/explain/compilers.njk`. Drawings: `scripts/diagrams/compilers-scenes.mjs`.

Sources read on 2026-12-12. The web pages change, so check them again before
editing a slide. The Lumen slides rest on Aymen's own post and on the Lumen
site, which he writes.

- CI: Robert Nystrom, Crafting Interpreters, chapter 2, "A Map of the Territory". https://craftinginterpreters.com/a-map-of-the-territory.html
- V8L: V8 blog, "Launching Ignition and TurboFan", 15 May 2017. https://v8.dev/blog/launching-ignition-and-turbofan
- V8I: V8 docs, Ignition. https://v8.dev/docs/ignition
- SP: V8 blog, "Sparkplug, a non-optimizing JavaScript compiler". https://v8.dev/blog/sparkplug
- NODE: Node.js, Introduction to Node.js. https://nodejs.org/en/learn/getting-started/introduction-to-nodejs
- MDN: MDN, Memory management. https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management
- TS: TypeScript handbook, TypeScript for the New Programmer. https://www.typescriptlang.org/docs/handbook/typescript-from-scratch.html
- ZIG: Zig, language overview. https://ziglang.org/learn/overview/
- LUM: Lumen home page. https://lumen-lang.org/
- POST: Aymen's post, "Lumen - Write TypeScript, Compile to a native binary". `site/posts/lumen-write-typescript-compile-to-a-native-binary.md`

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Code is text | Code is text written for people. | **ours**, close to CI | CI: "A scanner (or lexer) takes in the linear stream of characters and chunks them together into a series of something more akin to “words”." |
| 1 | Code is text | A processor runs machine code, the instructions of one kind of chip. | CI | "If we generate real machine code, we get an executable that the OS can load directly onto the chip." / "If your compiler targets x86 machine code, it’s not going to run on an ARM device." |
| 1 | Code is text | An interpreter or a compiler turns the text into instructions. | CI | Section 2.3, "Compilers and Interpreters". |
| 2 | Reading the code | A scanner cuts the text into tokens. | CI | "A scanner (or lexer) takes in the linear stream of characters and chunks them together into a series of something more akin to “words”." |
| 2 | Reading the code | A parser builds a tree from the tokens. | CI | "A parser takes the flat sequence of tokens and builds a tree structure that mirrors the nested nature of the grammar." |
| 2 | Reading the code | A statically typed language checks types on the tree, before the program runs. | CI | "If the language is statically typed, this is when we type check." / "The language we’ll build in this book is dynamically typed, so it will do its type checking later, at runtime." |
| 3 | The interpreter | An interpreter takes the code and runs it immediately. | CI | "when we say an implementation “is an interpreter”, we mean it takes in source code and executes it immediately." |
| 3 | The interpreter | A simple one walks the tree, one node at a time. | CI | "To run the program, the interpreter traverses the syntax tree one branch and leaf at a time, evaluating each node as it goes." |
| 3 | The interpreter | The interpreter has to be there every time the program runs. | CI | "If the language is run inside an interpreter or VM, then the runtime lives there." |
| 4 | The compiler | A compiler translates the code into another form and does not run it. | CI | "When we say a language implementation “is a compiler”, we mean it translates source code to some other form but doesn’t execute it. The user has to take the resulting output and run it themselves." |
| 4 | The compiler | Machine code is loaded straight onto the chip. | CI | "If we generate real machine code, we get an executable that the OS can load directly onto the chip." |
| 5 | JavaScript does both | V8 is the engine of Chrome and Node.js. | NODE | "Node.js runs the V8 JavaScript engine, the core of Google Chrome, outside of the browser." |
| 5 | JavaScript does both | V8 runs JavaScript as bytecode in its interpreter, Ignition, and TurboFan is its optimizing compiler. | V8L, V8I | V8L: "The new pipeline is built upon Ignition, V8’s interpreter, and TurboFan, V8’s newest optimizing compiler." / "Ignition’s bytecode can be used to generate optimized machine code with TurboFan directly". V8I: "V8 features an interpreter called Ignition." |
| 5 | JavaScript does both | A hot loop is turned into machine code while the program runs. | SP | "currently this happens when an interpreted function is inside a hot loop (where it tiers-up to optimized code for that loop)" |
| 5 | JavaScript does both | This is called just-in-time compilation. | CI | "Naturally enough, this is called just-in-time compilation." |
| 6 | The runtime ships too | A program needs a runtime, such as a garbage collector. | CI | "if the language automatically manages memory, we need a garbage collector going in order to reclaim unused bits." / "All of this stuff is going at runtime, so it’s called, appropriately, the runtime." |
| 6 | The runtime ships too | JavaScript frees unused memory with a garbage collector. | MDN | "JavaScript automatically allocates memory when objects are created and frees it when they are not used anymore (garbage collection)." |
| 6 | The runtime ships too | TypeScript's compiler checks the types and erases them. | TS | "once TypeScript’s compiler is done with checking your code, it erases the types to produce the resulting “compiled” code." |
| 6 | The runtime ships too | The JavaScript runs on Node.js, with V8 and its garbage collector. | NODE, MDN | NODE: "Node.js runs the V8 JavaScript engine". The drawing names the three parts. |
| 7 | Lumen keeps the syntax | Lumen is a language Aymen is building. | POST | "Recently I've been designing a programming language." |
| 7 | Lumen keeps the syntax | It reads TypeScript syntax and checks every type when the program is built. | LUM | "Lumen type‑checks familiar TypeScript syntax and compiles it straight to a small, dependency‑free executable." / "Locals and return types infer; nothing is any." |
| 7 | Lumen keeps the syntax | A static subset: no prototypes, eval or dynamic shapes. | LUM, POST | LUM: "A predictable static subset of TypeScript: no prototypes, no eval, no dynamic shapes." |
| 8 | Lumen writes Zig | Lumen emits Zig, and Zig compiles it to a native binary. | POST | "Lumen type-checks familiar TypeScript syntax, emits Zig, and compiles that straight to a small, dependency-free native binary." / "Zig is the backend. Your TypeScript is type-checked, emitted as Zig, and compiled to a native binary from there." |
| 8 | Lumen writes Zig | Generics become specialized code for each type. | POST, LUM | POST: "Generics are monomorphized. Write once over a type parameter, and each instantiation compiles to specialized code." LUM: "generics monomorphized at compile time with no boxing." |
| 8 | Lumen writes Zig | Closures keep their variables on the heap, with no garbage collector. | POST | "Closures compile. Capture your locals, and they get lowered to a heap environment, with no garbage collector waiting behind them." |
| 9 | What is left | One small executable with no dependencies, and no VM, interpreter or Node.js inside. | LUM | "compiles it straight to a small, dependency‑free executable. No VM, no interpreter, no Node." |
| 9 | What is left | `lumen compile main.ts`, then `./main`. | LUM | "lumen compile main.ts && ./main" |
| 10 | The trade-off | Machine code is built for one target. | CI | "If your compiler targets x86 machine code, it’s not going to run on an ARM device." |
| 10 | The trade-off | Lumen builds for another target with `--target`. | LUM | "Name a target with --target and ask for --static to get a self-contained binary that runs anywhere" |
| 10 | The trade-off | The same source can compile to WebAssembly. | POST | "Lumen compiles to a native binary, or to WebAssembly, from the same source." |
| 10 | The trade-off | V8 still wins on loops that allocate millions of short-lived objects. | LUM | "Where V8 wins today: loops that allocate millions of throwaway objects, since Lumen has no generational garbage collector." |
| 10 | Drawing | x86_64 Linux and arm64 macOS as targets. | LUM | "The script installs on macOS and Linux (x86_64 and arm64)" |

Zig's own role (ZIG): "Cross-compiling is a first-class use case. Zig builds for all supported targets independently of the host." Not on a slide yet.
