# How Angular checks a component tree

Page: `site/explain/angular-change-detection.njk`. Drawings: `scripts/diagrams/angular-change-detection-scenes.mjs`.
Written on 2026-12-18. Published on 2026-12-18, listed. The author approved the one **ours** claim (slide 5) by publishing.

The subject is how Angular change detection walks a component tree: the Eager
and OnPush strategies, what marks a component for a check, and signals. The
Angular render experiment is the worked example from slide 2 on: each slide
states the rule from the Angular documentation first, then shows it in the
experiment's code where the experiment has it.

The experiment does not run Angular. It is a three.js drawing of the rules
(its only imports are `three` and three of its examples, EXP 13-16). What it
shows about Angular is only as good as the docs passages below.

The angular.dev pages were fetched on 2026-12-18. They describe the current
Angular, in which OnPush is the default (since v22) and the old `Default`
strategy is called `Eager`. `fetch.sh` lists them for reference. They are web
pages, not papers, and are not stored in the repository. Read them again
before editing a slide.

- **EXP**: `scripts/experiments/angular-render.js` on `master`, last changed in commit 69f84a7 ("Angular render: component tree in cubes, zone.js, OnPush and signals (unlisted)", 16 December 2026). Line numbers below are at that commit. Excerpts are copied verbatim, with the indentation of the first line removed. The page is `site/experiments/3d-art/angular-render.njk`, at https://aymen.co/experiments/3d-art/angular-render/.
- **PERF**: angular.dev, "Runtime performance optimization". https://angular.dev/best-practices/runtime-performance
- **SKIP**: angular.dev, "Skipping component subtrees". https://angular.dev/best-practices/skipping-subtrees
- **ZONE**: angular.dev, "Resolving zone pollution". https://angular.dev/best-practices/zone-pollution
- **ZL**: angular.dev, "Angular without ZoneJS (Zoneless)". https://angular.dev/guide/zoneless
- **CDS**: angular.dev API, `ChangeDetectionStrategy`. https://angular.dev/api/core/ChangeDetectionStrategy
- **CDR**: angular.dev API, `ChangeDetectorRef`. https://angular.dev/api/core/ChangeDetectorRef
- **SIG**: angular.dev, "Angular Signals". https://angular.dev/guide/signals

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | A tree of components | An Angular app is a tree of components. | SKIP | "Angular runs change detection over your entire component tree to make sure that the most up-to-date state of your data structures is reflected in the DOM." |
| 1 | A tree of components | Change detection checks whether the data changed and which part of the page needs an update. | PERF | "Change detection is the process through which Angular checks to see whether your application state has changed, and if any DOM needs to be updated." |
| 1 | A tree of components | It walks the components from top to bottom. | PERF | "At a high level, Angular walks your components from top to bottom, looking for changes." |
| 1 | Drawing | The tree drawn is the experiment's shop, with its short names. | EXP 29-37 | `// The app: a small shop. Short names are used on narrow screens.` and the `TREE` constant. |
| 2 | The experiment | The experiment draws a small shop as a tree, one block of cubes per component. | EXP 1-3, 29 | "Angular render: an app drawn as a tree of components, each one a block of small cubes." / `// The app: a small shop.` |
| 2 | The experiment | Tap a block to change its data and watch which blocks are checked. | EXP 2-3 | "Tap a block to change its data, then watch which blocks Angular checks under three strategies." Excerpt: EXP 30-32. |
| 2 | The experiment | It is a three.js drawing and does not run Angular. | EXP 13-16 | The four imports are `three` and three files from `three/examples/jsm/`. Nothing from `@angular` is imported. |
| 3 | Zone.js starts a check | Zone.js watches events, timers and network requests, and Angular schedules change detection after them. | ZONE | "Zone.js is a signaling mechanism that Angular uses to detect when an application state might have changed. It captures asynchronous operations like setTimeout, network requests, and event listeners. Angular schedules change detection based on signals from Zone.js." |
| 3 | Zone.js starts a check | Zone.js cannot see whether the state really changed, so checks can run more often than needed. | ZL | "ZoneJS does not have any insight into whether application state actually changed and so this synchronization is triggered more frequently than necessary." |
| 4 | Without zone.js | Since Angular 21, an app runs without zone.js by default. | ZL | "Zoneless is the default in Angular v21+ so you do not need to do anything to enable it." |
| 4 | Without zone.js | Angular then waits to be told. The notifications include markForCheck, setInput, a signal read in a template, a template listener. | ZL | "Angular relies on notifications from core APIs in order to determine when to run change detection and on which views. These notifications include: ChangeDetectorRef.markForCheck (called automatically by AsyncPipe) / ComponentRef.setInput / Updating a signal that's read in a template / Bound host or template listeners callbacks / Attaching a view that was marked dirty by one of the above". The last item is left off the slide. |
| 5 | Eager checks everything | The strategy of a component decides whether a check visits it. An Eager component is checked every time the walk reaches it. | CDS | Eager: "Use the Eager strategy, meaning that the component is checked eagerly when the change detection traversal reaches it, rather than only checking under certain circumstances (e.g. markForCheck, a signal in the template changed, etc)." |
| 5 | Eager checks everything | When every component is Eager, one change checks the whole tree. | SKIP | "If Angular handles an event within a component with the Eager strategy, the framework executes change detection on the entire component tree. Angular will skip descendant component subtrees with roots using OnPush, which have not received new inputs." With no OnPush component, nothing is skipped. |
| 5 | Eager checks everything | The experiment's Zone.js tab is that case, and `visit` is every node. | EXP 5, 227, **ours** | `// Zone.js: any change checks every component, from the root down.` Excerpt: EXP 227, `mode === "zone" ? nodes`. That the tab stands for an app where every component is Eager is **ours**: a reading of the code, which names the trigger (zone.js) and not the strategy. |
| 5 | Eager checks everything | Eager used to be called Default, and that name is deprecated. | CDS | `Default: ChangeDetectionStrategy.Eager;` / "Default @deprecated Use Eager instead. This value is equivalent to setting Eager and is due to be removed." |
| 6 | OnPush waits for a reason | An OnPush component and everything under it are checked only for one of four reasons. | SKIP | "It instructs Angular to run change detection for a component subtree only when: The root component of the subtree receives new inputs as the result of a template binding. [...] Angular handles an event (for example using event binding, output binding, or @HostListener ) in the subtree's root component or any of its children whether they are using OnPush change detection or not. A component in the subtree is marked for check, for example with ChangeDetectorRef.markForCheck or by AsyncPipe. A signal read in the template of a component in the subtree changes." |
| 6 | OnPush waits for a reason | Since Angular 22, OnPush is the default. | SKIP, CDS | SKIP: "OnPush is the default change detection strategy in Angular (since v22)." CDS: "NOTE: OnPush is enabled by default." |
| 7 | An event checks the path up | When an OnPush component handles an event, Angular also checks the components above it, because it is part of their view. | SKIP | "If Angular handles an event in a component with OnPush, the framework will execute change detection in the entire component tree, including the component's ancestors." / "Angular checks MainComponent as well because LoginComponent is part of its view." |
| 7 | An event checks the path up | OnPush subtrees outside it with no new inputs are skipped. | SKIP | "Angular will ignore component subtrees with roots using OnPush, which have not received new inputs and are outside the component which handled the event." |
| 7 | An event checks the path up | In the OnPush tab every component is OnPush, so a tap checks the path from the root to the block. | EXP 6, 105, 226-227 | `// OnPush (on every component): the changed one and the ones above it.` Excerpt: EXP 105. Line 227: `mode === "onpush" ? path`. |
| 8 | markForCheck | A component is marked dirty when its inputs change or an event fires in its view. A timer that changes the data does neither. | CDR | markForCheck: "Components are normally marked as dirty (in need of rerendering) when inputs have changed or events have fired in the view. Call this method to ensure that a component is checked even if these triggers have not occurred." The timer is the docs' own example: `setInterval(() => { this.numberOfTicks++; // require view to be updated this.ref.markForCheck(); }, 1000);` |
| 8 | markForCheck | markForCheck marks the view as changed so it is checked again. | CDR | "When a view uses the ChangeDetectionStrategy#OnPush (checkOnce) change detection strategy, explicitly marks the view as changed so that it can be checked again." |
| 8 | markForCheck | The async pipe calls it for you. | ZL | "ChangeDetectorRef.markForCheck (called automatically by AsyncPipe)" |
| 9 | Same object, no check | Angular compares the old and new input with Object.is. | SKIP | "Angular compares the current and past value of the input with Object.is." |
| 9 | Same object, no check | An object changed in place, same reference: no check. | SKIP | "Modifying object references. In case an input receives a mutable object as value and you modify the object but preserve the reference, Angular will not invoke change detection. That's the expected behavior because the previous and the current value of the input point to the same reference." |
| 10 | A signal refreshes its reader | A signal is a value that notifies its readers when it changes. | SIG | "A signal is a wrapper around a value that notifies interested consumers when that value changes." |
| 10 | A signal refreshes its reader | When an OnPush component reads a signal in its template, Angular tracks it as a dependency of that component. | SIG | "When you read a signal within an OnPush component's template, Angular tracks the signal as a dependency of that component. When the value of that signal changes, Angular automatically marks the component to ensure it gets updated the next time change detection runs." |
| 10 | A signal refreshes its reader | Angular refreshes only the components that read the signal. | SKIP | "A signal read in the template of a component in the subtree changes. Angular then refreshes only the components that read the signal." |
| 11 | Passed through, not checked | The Signals tab refreshes the tapped block alone. | EXP 227-228 | `: [target]` in `visit`, and `check(n, n === target)` for each visited node. |
| 11 | Passed through, not checked | It still draws the way down from the root as a faint line. | EXP 7-8, 230-232 | "Signals: Angular walks down to the component that reads the signal and refreshes only that one. The ones above it are passed through, not checked." Excerpt: EXP 231-232. |
| 11 | Passed through, not checked | angular.dev says only that the readers are refreshed. The faint walk is the experiment's own picture. | SKIP | The SKIP passage of slide 10 is the only angular.dev sentence found on which components a signal refreshes. None of the pages read says how Angular reaches them, so the slide gives the walk as the experiment's picture, not as a documented fact. |
| 12 | One tap, three checks | Every component Eager: the tap checks all of them. Every component OnPush: the path up. A signal: only its reader. | EXP 5-8, 227 | Excerpt: EXP 5-8. The three cases are slides 5, 7 and 10. |
| 13 | Read further | The pages and the experiment. | SKIP, ZL, SIG, CDS | The 2017 post "Start your Angular WebApp" (`site/posts/start-your-angular-webapp.md`) loads zone.js with a script tag and calls it "A library used by Angular, primarily for detecting changes to data." The site has no other post on change detection. |

Drawings:

- Slide 3, "it sees the task, not the data": ZL, the passage of slide 3.
- Slide 4, "Angular waits to be told": ZL, "Angular relies on notifications from core APIs".
- Slide 8, "setInterval" and "ticks++": the CDR example, `numberOfTicks++` shortened.
- Slide 12, all three trees show a tap on the first card, the target the drawing uses throughout.
