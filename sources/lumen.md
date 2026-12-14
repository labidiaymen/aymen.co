# How Lumen compiles TypeScript

Page: `site/explain/lumen.njk`. Drawings: `scripts/diagrams/lumen-scenes.mjs`.

Sources read on 2026-12-12. The compiler passages are the `//!` headers of the
source files, at commit 6ac4b77d2f6cba8eb0c510da97315b1537f3a604 (3 September
2026) of https://github.com/lumen-lang-org/lumen. The code moves fast: read the
headers again before editing a slide.

- POST: Aymen's post, "Lumen - Write TypeScript, Compile to a native binary". `site/posts/lumen-write-typescript-compile-to-a-native-binary.md`
- LUM: Lumen home page. https://lumen-lang.org/
- README: Lumen README. https://github.com/lumen-lang-org/lumen/blob/main/README.md
- LEX: `src/lumen_lexer.zig`. PAR: `src/lumen_parser.zig`. CHK: `src/lumen_check.zig`. GEN: `src/lumen_check_generics.zig`. OPT: `src/lumen_opt.zig`. EMIT: `src/lumen_emit.zig`. COMP: `src/lumen_compiler.zig`. ESC: `src/lumen_escape.zig`. CLI: `src/lumen.zig`.

**Garbage collector.** The post used to say "No garbage collector". It was fixed
on 2026-12-12 and now reads "No VM. No interpreter. No Node." The code at 6ac4b77
links a conservative collector, bdwgc, by default (CLI, below), and the slides
follow the code. Still open with Aymen: the post lists "a garbage collector" among
TypeScript's problems. Some code comments at 6ac4b77 still describe the old
never-freed arena: trust the code, not the comments.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | TypeScript syntax, no engine | Lumen is a language Aymen is building. | POST | "Recently I've been designing a programming language." |
| 1 | TypeScript syntax, no engine | It compiles TypeScript syntax ahead of time to a native binary, with no JavaScript engine. | README, LUM | README: "Lumen takes the TypeScript syntax you already know and compiles it ahead-of-time to a native executable". LUM: "No VM, no interpreter, no Node." |
| 1 | TypeScript syntax, no engine | The syntax was never the hard part. The runtime was. | POST | "the syntax was never the hard part of Rust or Zig. The runtime was." |
| 2 | A static subset | Fixed static types, local types inferred. | README | "`.ts` source, fixed static types with local inference" |
| 2 | A static subset | No prototypes, eval or dynamic shapes, which would make the compiler guess. | LUM, POST | LUM: "A predictable static subset of TypeScript: no prototypes, no eval, no dynamic shapes." POST: "No dynamic shapes that make the compiler guess." |
| 3 | The lexer | Stage 1, hand-written, text to tokens. | LEX | "The lexer (tokenizer) -- stage 1 of the compiler." / "It is a small, hand-written scanner with only a few characters of lookahead." |
| 3 | The lexer | A slash is division or a regex, decided by the token before it, as in JavaScript. | LEX | "a leading `/` is ambiguous between *division* and the start of a *regex literal*. It is resolved exactly the way JavaScript does -- by remembering the previous significant token in `prev`." |
| 4 | The parser | Stage 2, recursive descent, builds the AST, no type checking. | PAR | "The parser -- stage 2 of the compiler." / "It is a hand-written recursive-descent parser" / "it does no type checking and no code generation" |
| 5 | The type checker | Stage 3 checks every type. | CHK | "The type checker -- stage 3, between parsing and codegen." / "computes and validates a `Type` for every expression and declaration" |
| 5 | The type checker | Generics get a copy per type, nothing boxed or checked at run time. | GEN, POST | GEN: "Lumen's generics are resolved entirely at compile time" / "each concrete use (`f<int>(...)`, `new C<string>()`, ...) triggers `specializeFunction`/`specializeClass`/`specializeType`". POST: "No boxing, no runtime type juggling." |
| 6 | Allocate less | Passes rewrite the tree to allocate less, never changing the result. | OPT | "Optimization passes over the AST -- the \"allocate less\" passes." / "They never change what a program computes" |
| 6 | Allocate less | A string that starts empty and is only ever extended with `s = s + x` becomes one reused buffer. | OPT | "a `let s = \"\"` that is only ever extended via `s = s + ...` becomes a reused `ArrayList` buffer instead of reallocating on every `+`" / "a variable qualifies only when EVERY use is a provable append or a plain read; anything unusual (reset, `+=`, capture, Ref, shadowing) bails". "In a loop" was dropped on 2026-12-14: it is not in the source. |
| 7 | Zig does the rest | The last stage emits Zig, and Zig builds the binary. | EMIT | "Code generation -- the final stage: typed AST -> Zig source text." / "`lumen.zig` then hands the result to `zig build-exe`." |
| 7 | Zig does the rest | Low-level optimization, machine code and cross-compilation come from Zig and LLVM. | COMP | "Using Zig as the backend means we write the front-end and lowering first; optimization, native codegen, and cross-compilation come from Zig/LLVM." "Low-level" added on 2026-12-14, since slide 6 shows Lumen's own passes. |
| 8 | Memory | A class instance that never leaves its function is built on the stack, proven by escape analysis. | ESC | "Escape analysis for class instances" / "A `const v = new C(args)` whose instance never escapes its function can be built on the stack instead of the scratch arena" / "1. The class `C` is non-generic and its constructor does not throw." |
| 8 | Memory | In a native build, the rest is freed by default by a conservative collector, bdwgc. | CLI | "LUMEN_NO_GC=1 compiles without the conservative collector (the old grow-only arena)" / `.gc = !wasm and !g_no_gc`: no collector in `--wasm` builds or with LUMEN_NO_GC=1. Fixed on 2026-12-14 after a review against the sources. |
| 9 | One file | One executable, or one WebAssembly file with `--wasm`. | README | "compiles it ahead-of-time to a native executable or **one self-contained WebAssembly module**" / "lumen compile --wasm hello.ts # one .wasm file" |
| 9 | One file | With `--static`, the binary needs nothing from the system at run time: libc and the collector are linked in, and there is no loader. Runs on Ubuntu, Rocky Linux and Alpine. | README | "The result needs nothing resolved at run time — no libc, no collector, no loader". The README means nothing is resolved from the system: musl and the collector are built in. The slide quoted "no collector" before 2026-12-14, which read as no garbage collector. |
| 10 | Where V8 still wins | Lumen starts faster than Node.js. | LUM | "~17× faster startup 3 ms vs 53 ms for a trivial program" |
| 10 | Where V8 still wins | V8 wins on loops that allocate millions of throwaway objects, because Lumen has no generational collector. | LUM | "Where V8 wins today: loops that allocate millions of throwaway objects, since Lumen has no generational garbage collector." |
| 10 | Drawing | "V8: generational collector". | V8 | V8 blog, "Trash talk": "The heap in V8 is split into different regions called generations." https://v8.dev/blog/trash-talk |
