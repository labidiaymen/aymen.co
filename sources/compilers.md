# How interpreters and compilers work

Page: `site/explain/compilers.njk`. Drawings: `scripts/diagrams/compilers-scenes.mjs`.

Sources read on 2026-12-12. The web pages change, so check them again before
editing a slide. Lumen is kept out of this course on purpose: it gets its own.

- CI: Robert Nystrom, Crafting Interpreters, chapter 2, "A Map of the Territory". https://craftinginterpreters.com/a-map-of-the-territory.html
- V8L: V8 blog, "Launching Ignition and TurboFan", 15 May 2017. https://v8.dev/blog/launching-ignition-and-turbofan
- V8I: V8 docs, Ignition. https://v8.dev/docs/ignition
- SP: V8 blog, "Sparkplug, a non-optimizing JavaScript compiler". https://v8.dev/blog/sparkplug
- MAG: V8 blog, "Maglev, V8's fastest optimizing JIT", December 2023. https://v8.dev/blog/maglev
- NODE: Node.js, Introduction to Node.js. https://nodejs.org/en/learn/getting-started/introduction-to-nodejs
- MDN: MDN, Memory management. https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management
- TS: TypeScript handbook, TypeScript for the New Programmer. https://www.typescriptlang.org/docs/handbook/typescript-from-scratch.html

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
| 5 | Bytecode and virtual machines | Bytecode is instructions for a chip that does not exist. A virtual machine is a program that plays that chip. | CI | "Instead of instructions for some real chip, they produced code for a hypothetical, idealized machine." / "we generally call it bytecode" / "Or you can write a virtual machine (VM), a program that emulates a hypothetical chip supporting your virtual architecture at runtime." |
| 5 | Bytecode and virtual machines | Slower than machine code, because every instruction is simulated each time. | CI | "Running bytecode in a VM is slower than translating it to native code ahead of time because every instruction must be simulated at runtime each time it executes." |
| 6 | Compiling to another language | TypeScript's compiler checks the types, erases them, and outputs JavaScript. | TS | "once TypeScript’s compiler is done with checking your code, it erases the types to produce the resulting “compiled” code." / "TypeScript never changes the runtime behavior of JavaScript code." |
| 6 | Compiling to another language | Compilers that output C have a long history, and a C compiler finishes the job. | CI | "there began a long tradition of compilers that produced C as their output language." / "Either way, you then run that resulting code through the output language's existing compilation pipeline" |
| 7 | JavaScript does both | V8 is the engine of Chrome and Node.js. | NODE | "Node.js runs the V8 JavaScript engine, the core of Google Chrome, outside of the browser." |
| 7 | JavaScript does both | V8 runs JavaScript as bytecode in its interpreter, Ignition, and TurboFan is its optimizing compiler. | V8L, V8I | V8L: "The new pipeline is built upon Ignition, V8’s interpreter, and TurboFan, V8’s newest optimizing compiler." / "Ignition’s bytecode can be used to generate optimized machine code with TurboFan directly". V8I: "V8 features an interpreter called Ignition." |
| 7 | JavaScript does both | Code that runs often is compiled to machine code while the program runs: first by Sparkplug and Maglev, then the hottest code by TurboFan. | SP, MAG | SP: "which nestles between the Ignition interpreter and the TurboFan optimising compiler." MAG: "Maglev sits between our existing Sparkplug and TurboFan compilers, and fills the role of a fast optimizing compiler that generates good enough code, fast enough." / "Until 2021 V8 had two main execution tiers". The slide named TurboFan as the only compiler before 2026-12-14. |
| 7 | JavaScript does both | This is called just-in-time compilation. | CI | "Naturally enough, this is called just-in-time compilation." |
| 8 | The runtime comes too | A program needs a runtime, such as a garbage collector. | CI | "if the language automatically manages memory, we need a garbage collector going in order to reclaim unused bits." |
| 8 | The runtime comes too | JavaScript frees unused memory with a garbage collector. | MDN | "JavaScript automatically allocates memory when objects are created and frees it when they are not used anymore (garbage collection)." |
| 8 | The runtime comes too | A fully compiled language puts its runtime in the executable. In an engine, the runtime lives there. | CI | "In a fully compiled language, the code implementing the runtime gets inserted directly into the resulting executable." / "If the language is run inside an interpreter or VM, then the runtime lives there." Title and drawing changed on 2026-12-14 from "ships" to "comes" and "what runs with your code": Node.js is installed apart from the program, not shipped with it. The drawing nests the collector inside V8, and V8 inside Node.js. |
| 8 | The runtime comes too | A TypeScript program run with Node.js runs on V8 and its garbage collector. | NODE, MDN | NODE: "Node.js runs the V8 JavaScript engine". MDN: "frees it when they are not used anymore (garbage collection)." Narrowed on 2026-12-15 from "A TypeScript program runs with Node.js": TypeScript also runs in browsers, Deno and Bun. |
| 9 | The trade-off | Machine code is built for one chip. x86 code does not run on ARM. | CI | "If your compiler targets x86 machine code, it’s not going to run on an ARM device." |
| 9 | The trade-off | A JIT compiles when the program runs on the user's machine, for that chip. | CI | "On the end user’s machine, when the program is loaded — either from source in the case of JS, or platform-independent bytecode for the JVM and CLR — you compile it to native code for the architecture their computer supports." Changed on 2026-12-15 from "loads": V8 compiles while the program runs (slide 7). |
| 9 | The trade-off | The engine that compiles just in time has to be on every machine that runs the program. | CI | "On the end user's machine, when the program is loaded". The slide said "ships with every program" before 2026-12-14, which is wrong for browsers, the JVM and the CLR. |
| 10 | The spec is the new code | A compiler turns one language into another. | CI | "Compiling is an implementation technique that involves translating a source language to some other — usually lower-level — form." |
| 10 | The spec is the new code | Even the code can be that output: a coding agent writes it from a spec. The spec is the new code. | **ours** | Aymen's own idea, in his words. Approved for publishing on 2026-12-12. |
