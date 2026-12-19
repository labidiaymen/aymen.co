---
title: "Agent-native delivery"
seoTitle: "Agent-native delivery: a white paper on building an agent workflow platform"
date: 2026-12-18
categories: ["ai"]
description: "Producing the thing is now the cheap half, and the checking is the job."
permalink: "/ai/agent-native-delivery/"
unlisted: true
---
The first ticket that our agent platform turned into a merge request looked good. The pipeline was green, and the agent had fixed some broken tests by itself.

Then we reviewed the changes outside the platform. The agent had also changed other buttons, and nobody had asked for that. The pipeline was green, but the change was wrong.

This paper describes the platform we built after that ticket. It covers what the platform is made of, where the model decides, where plain code decides, and how the developers came to use it.

## Why a platform

Everybody was building their own tool for agentic workflows. Each tool solved the problem of the person who built it.

We did not judge the technology. We asked the same two things of each idea: could it work with the other tools, and could we build on top of it. That removed the specific workflows from the list. We kept the platform: a place where we can build workflows, with a set of tools to manage everything around them.

We did not want something fancy that does everything and goes in every direction. We wanted something that matches our need, that we can adapt quickly, test, and give to people to test.

## The workflow is a graph

A workflow is the path a piece of work takes. Each step is a node, and the arrows between the nodes decide what happens next. A ticket comes in at one end, and a draft merge request comes out at the other.

<figure class="diagram">
<svg viewBox="0 0 800 350" role="img" aria-labelledby="bk5-title bk5-desc" preserveAspectRatio="xMidYMid meet">
  <title id="bk5-title">The full graph, with the run details and the agent step</title>
  <desc id="bk5-desc">A workflow canvas in the style of a workflow editor. Six nodes run left to right: ticket, plan, build, check, review and human. The check can send the work back to the build, with a limit. A panel on the right first shows the details of the run. Then a cursor selects the build node, which is the coding agent, and the panel switches to the details of that agent step: its model, its container, its access, its time limit, its tools, its secrets, its skills and what it writes.</desc>
  <defs><pattern id="gp" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="var(--text-muted)" opacity=".35"/></pattern></defs><rect x="4" y="4" width="540" height="342" rx="10" fill="url(#gp)" stroke="var(--text-muted)" stroke-opacity=".3"/><path class="dg-box " d="M17.526775891905082,122.40199797083717 C49.75894618232685,120.14374137047852 71.30174899324857,121.74577117163956 90.00405192491787,119.63175177673425 C90.58668017531124,146.00912947808817 87.548779249214,156.82226475408405 92.49513987684396,175.93793726080932 C61.903891087697765,174.8588738447795 41.547697545517096,175.5611214647354 19.57315683461407,174.70727777537297 C21.953413637566108,155.15668199251252 18.269979358077972,138.87871869419644 21.759427787856865,117.18793559153002"/><path class="dg-box dg-box2 " d="M19.464133978804636,120.32415270936869 C48.04519820331838,120.10058283926946 69.18291831141474,118.85719180170315 90.37106871738614,120.10289073111625 C89.01846289705414,142.78584856990997 88.11301602079207,160.75831694791944 91.4856040496312,175.75374579534574 C61.86059069743408,174.11068892507382 41.95782175821151,176.4022794975444 21.799848677730118,178.3587662004208 C19.058364034424706,154.54660818737307 19.03694927763983,137.17753641739375 20.65802872327996,119.16455137900289"/><text font-size="12" class="dg-label" x="55" y="153" text-anchor="middle">ticket</text><text class="dg-sub" x="55" y="194" text-anchor="middle" font-size="10">trigger</text><circle cx="20" cy="148" r="3.5" fill="var(--text-muted)"/><circle cx="90" cy="148" r="3.5" fill="var(--text-muted)"/><path class="dg-line dg-runtime fl" style="animation-delay:0s" d="M94,148 L106,148"/><path class="dg-box " d="M106.43240559144523,121.70395448999663 C135.3372535714122,121.53996467778458 158.62082672311033,121.33810997188003 179.48389816469694,119.72344398602073 C179.33491516291858,146.29171867537858 177.68584060770732,159.32188911560078 178.91777801672825,177.2292385118684 C150.6715965285765,177.14350319078355 130.86355591023505,175.6119976053536 109.32593155085385,174.22773933444532 C110.07263961647294,155.41915939055343 106.34119737187456,137.78528102202588 109.62379384232861,115.62771248823391"/><path class="dg-box dg-box2 " d="M108.17740382006271,118.5846436028763 C134.10838356642444,117.5442299246994 155.66828901747627,118.25082868372594 178.989067407087,120.26023447642113 C178.58696091318828,144.53612883176473 177.19294178564704,160.18911822004668 176.13587486773537,173.63161733752656 C150.8992817827497,176.06833732247742 129.83655297911565,174.9897841222071 110.34896123635069,177.73535049158863 C108.70993364006743,151.7033152344652 108.96311047834489,135.4932885652377 108.31079188120123,120.48344481223424"/><text font-size="12" class="dg-label" x="143" y="153" text-anchor="middle">plan</text><text class="dg-sub" x="143" y="194" text-anchor="middle" font-size="10">model</text><circle cx="108" cy="148" r="3.5" fill="var(--text-muted)"/><circle cx="178" cy="148" r="3.5" fill="var(--text-muted)"/><path class="dg-line dg-runtime fl" style="animation-delay:0.4s" d="M182,148 L194,148"/><path class="dg-box dg-runtime sel" d="M193.85585165040374,118.496110588776 C226.40840405454318,117.78599858297315 243.71232643779942,117.90525287408626 267.9260405024635,119.68156159025689 C265.1339308031061,147.36312229850475 266.80324709569254,158.10131294792578 263.83194601551253,176.96455410284202 C238.33318758142795,175.09457445218908 215.95879030295592,176.3204274190685 196.40879488126785,178.06233263228197 C193.63974428183388,151.43347381294402 194.72066266891576,137.82371782228526 197.65927648737994,120.35652685391555"/><path class="dg-box dg-box2 dg-runtime sel" d="M197.05212927030033,117.66185522087005 C225.12979665567624,121.42354428950863 243.38931739371705,118.65345910245249 266.94763666551916,120.34976720942639 C267.33876562297286,147.6599051498621 267.57817602347495,158.30251379087684 266.2318930638637,175.77954626189523 C236.01280736947098,178.19608083586027 216.21101987441583,173.5366562605075 195.7758956077862,176.55114448212606 C197.65589273169445,154.97398898781927 193.5300258398196,136.26943951862373 195.39474523155707,117.94064986819431"/><text font-size="12" class="dg-human-text" x="231" y="153" text-anchor="middle">build</text><text class="dg-sub" x="231" y="194" text-anchor="middle" font-size="10">agent</text><circle cx="196" cy="148" r="3.5" fill="var(--text-muted)"/><circle cx="266" cy="148" r="3.5" fill="var(--text-muted)"/><path class="dg-line dg-runtime fl" style="animation-delay:0.8s" d="M270,148 L282,148"/><path class="dg-box " d="M282.5055345301542,120.38240626588576 C309.70732045183297,121.59148827385692 333.33740818632646,120.94103396099109 354.24820625909985,119.40894186585626 C356.3102265618789,143.1655414821885 354.0357373070604,161.05338735783164 356.02047109814384,177.56072378347662 C327.2138915079245,173.86229848878565 302.92928472181285,178.24547833425248 285.72631383139003,174.42153191609378 C284.1900495601306,154.12736580512828 283.0951448686398,139.00791638116723 282.8840442902334,118.81660568868584"/><path class="dg-box dg-box2 " d="M283.9142843496121,121.82126820288657 C311.898572565242,118.2507735494295 332.45244863720256,117.72926807414241 356.3901511751535,122.12372064805763 C352.87693643634066,145.89034814983157 355.0573029534692,160.10889215628097 352.76531839429646,175.73491907223823 C324.9077210432886,174.7529015546911 302.9420304300459,176.58246866012107 283.5943826446749,174.68599116857442 C285.8478341420869,152.39027724326135 284.05247950672754,136.212311316427 286.3805606387931,117.0471780307345"/><text font-size="12" class="dg-label" x="319" y="153" text-anchor="middle">check</text><text class="dg-sub" x="319" y="194" text-anchor="middle" font-size="10">code</text><circle cx="284" cy="148" r="3.5" fill="var(--text-muted)"/><circle cx="354" cy="148" r="3.5" fill="var(--text-muted)"/><path class="dg-line dg-runtime fl" style="animation-delay:1.2000000000000002s" d="M358,148 L370,148"/><path class="dg-box " d="M372.3495872033991,121.94353461472483 C399.25069689832196,118.27288985288371 423.4658478819606,122.04275250646414 442.31080842149015,119.94443059081418 C440.5517275338302,144.32746563629593 444.029936911785,160.41523916894346 444.34116375671755,175.09160196855274 C411.9521113636215,175.46174696179187 393.6617307677687,174.69362354334146 370.7548972672107,178.1310442707646 C370.17893445523407,152.45770514670653 371.40796494572794,137.85597615407593 369.551990747476,117.9120153311696"/><path class="dg-box dg-box2 " d="M372.3799545778334,117.56681084635984 C399.9551404837776,118.70364308413288 420.7609676431217,118.97472202846535 444.2910553239244,119.62709725002158 C441.40337240784584,145.69221813818078 439.810435891296,160.18079040808638 442.6844878211545,175.02448415827214 C415.1309599893312,173.8462004663172 392.7292877744088,176.90674817720742 372.1737755549484,173.71994531164876 C373.85767367685105,154.0011166109243 370.6869490152164,137.0191461635377 372.9498721377225,116.00478041195534"/><text font-size="12" class="dg-label" x="407" y="153" text-anchor="middle">review</text><text class="dg-sub" x="407" y="194" text-anchor="middle" font-size="10">model</text><circle cx="372" cy="148" r="3.5" fill="var(--text-muted)"/><circle cx="442" cy="148" r="3.5" fill="var(--text-muted)"/><path class="dg-line dg-runtime fl" style="animation-delay:1.6s" d="M446,148 L458,148"/><path class="dg-box " d="M462.2107298694135,121.05404138730562 C485.92642831822224,122.33886972295068 506.85850465314394,122.46357158057558 528.7633240228814,120.47517418999932 C531.1659634130383,144.7161879072041 528.8483726984581,159.6974329485546 530.5550587191503,177.88265443052288 C499.8967392446458,178.05258980605407 481.372865797427,176.32349169385782 459.352114797501,177.0806757228359 C458.2108575108977,156.03314340940358 458.01318168664034,138.69874664153846 458.0699032547744,120.0257945379828"/><path class="dg-box dg-box2 " d="M458.5761439805274,120.27396574745605 C485.5001579523087,120.2806122450999 507.97259175846006,121.86537444794801 528.7009042507042,120.32028392088613 C527.977000475152,143.65731392547363 528.0190452935728,160.73644547054377 527.7821093798998,174.83192136945758 C500.1533193591299,175.81779590356993 481.69695651680087,175.7491115342123 462.05290496561344,174.75110566674317 C458.2141131165969,151.55218899867134 460.92276960770727,134.76884775183578 458.9938379831118,117.65629518132484"/><text font-size="12" class="dg-label" x="495" y="153" text-anchor="middle">human</text><text class="dg-sub" x="495" y="194" text-anchor="middle" font-size="10">approve</text><circle cx="460" cy="148" r="3.5" fill="var(--text-muted)"/><circle cx="530" cy="148" r="3.5" fill="var(--text-muted)"/><path class="dg-line dg-back" d="M283,204 C283,262 195,262 195,204"/><path class="dg-line dg-back" d="M189,212 L195,203 L201,212"/><text class="dg-edge dg-edge-back" x="239" y="282" text-anchor="middle" font-size="11">back, with a limit</text><path class="dg-box dg-runtime" d="M559.7039889116791,9.188494087051831 C648.5864235640905,11.854047330261231 722.0574561615276,10.028594733462015 788.0027186872916,7.614358812623824 C790.5717524714171,160.49673176021162 790.2585363400907,242.25910282310053 788.382372856551,341.0248614864074 C699.6526518606361,341.34451389491767 625.7804609301875,342.23911777359393 559.0761183516943,339.6812671433116 C560.4410694860579,207.43017959684607 560.2157764456774,108.89368438832167 558.5014705671936,7.274578095308774"/><path class="dg-box dg-box2 dg-runtime" d="M556.2044315341415,9.12193313316532 C651.2851216091705,9.864673019556642 718.2058451415533,8.656057864965899 789.9979916226575,8.70125055369048 C790.9448839740105,156.8066362146319 792.10092738485,241.45580983299564 788.0127680304054,340.93752041619155 C697.1997359525877,338.37060034315596 625.6274851622654,340.30009538065644 559.0696470754079,337.64807820327025 C560.1848644151747,205.995992899172 555.8932107986851,107.14557403356096 557.9789570283513,6.711670041648517"/><g class="p-run"><text class="dg-human-text" x="674" y="42" text-anchor="middle">Run details</text><text class="dg-sub" x="574" y="86" font-size="11">status</text><text class="dg-label" x="574" y="104" font-size="12">done</text><text class="dg-sub" x="574" y="126" font-size="11">path</text><text class="dg-label" x="574" y="144" font-size="12">ticket to human</text><text class="dg-sub" x="574" y="166" font-size="11">time</text><text class="dg-label" x="574" y="184" font-size="12">within the limit</text><text class="dg-sub" x="574" y="206" font-size="11">retries</text><text class="dg-label" x="574" y="224" font-size="12">within the limit</text><text class="dg-sub" x="574" y="246" font-size="11">cost</text><text class="dg-label" x="574" y="264" font-size="12">low</text><text class="dg-sub" x="574" y="286" font-size="11">waiting on</text><text class="dg-label" x="574" y="304" font-size="12">a human</text></g><g class="p-agent"><text class="dg-human-text" x="674" y="42" text-anchor="middle">Agent step: build</text><text class="dg-sub" x="574" y="72" font-size="11">model</text><text class="dg-label" x="574" y="88" font-size="11">a coding model</text><text class="dg-sub" x="574" y="105" font-size="11">runs in</text><text class="dg-label" x="574" y="121" font-size="11">its own container</text><text class="dg-sub" x="574" y="138" font-size="11">access</text><text class="dg-label" x="574" y="154" font-size="11">edit, or read only</text><text class="dg-sub" x="574" y="171" font-size="11">time</text><text class="dg-label" x="574" y="187" font-size="11">limited</text><text class="dg-sub" x="574" y="204" font-size="11">tools</text><text class="dg-label" x="574" y="220" font-size="11">read, post comments</text><text class="dg-sub" x="574" y="237" font-size="11">secrets</text><text class="dg-label" x="574" y="253" font-size="11">named, never written out</text><text class="dg-sub" x="574" y="270" font-size="11">skills</text><text class="dg-label" x="574" y="286" font-size="11">from folders</text><text class="dg-sub" x="574" y="303" font-size="11">writes</text><text class="dg-label" x="574" y="319" font-size="11">notes and screenshots</text></g><path class="cur" d="M0,0 L0,18 L5,14 L9,22 L12,20 L8,13 L14,13 Z" fill="var(--text)" stroke="var(--bg,#111)" stroke-width="1"/><style>
    .fl{stroke-dasharray:6 6;animation:flow 1.6s linear infinite}
    @keyframes flow{to{stroke-dashoffset:-24}}
    .p-run{animation:prun 12s ease-in-out infinite}
    .p-agent{opacity:0;animation:pagent 12s ease-in-out infinite}
    @keyframes prun{0%,38%{opacity:1}44%,92%{opacity:0}98%,100%{opacity:1}}
    @keyframes pagent{0%,40%{opacity:0}46%,90%{opacity:1}96%,100%{opacity:0}}
    .sel{animation:selr 12s ease-in-out infinite}
    @keyframes selr{0%,40%{stroke-width:2.6}46%,90%{stroke-width:5}96%,100%{stroke-width:2.6}}
    .cur{animation:cur 12s ease-in-out infinite}
    @keyframes cur{0%{transform:translate(500px,300px);opacity:0}8%{opacity:1}34%,60%{transform:translate(214px,160px);opacity:1}72%,100%{transform:translate(500px,300px);opacity:0}}
    @media (prefers-reduced-motion: reduce){.fl,.p-run,.p-agent,.sel,.cur{animation:none}.p-run{opacity:0}.p-agent{opacity:1}.sel{stroke-width:5}.cur{transform:translate(214px,160px)}}
  </style>
</svg>
  <figcaption>The full graph. Select the coding agent step and its details open next to the run details.</figcaption>
</figure>

When a ticket comes in, the intake step reads it and the plan step writes down what will change. The build step starts a coding agent in its own container, with a copy of the code. The agent works on a branch, pushes its changes and waits for the pipeline. A verdict step checks the result of the pipeline, a review step reads the changes, and the last step opens a draft merge request for a person to review.

A node can be plain code, a call to a model, a chat agent or a full coding agent. Some nodes only decide, such as a condition, a switch or a filter that picks from a list without asking a model. Others repeat work, such as a loop with a limit.

The path is drawn by a human, so it is always clear where a piece of work is and why it stopped.

## The bricks

**The skill.** A skill is a short file that tells an agent how to do one kind of job. It holds the rules for that job in plain text, the same way you would explain it to a new colleague. Skills live in folders, grouped by project. A step lists the folders it wants, and the agent reads a skill only when the job needs it.

**The file system.** An agent forgets. A long conversation fills up, and what was said at the start gets lost. So the context lives in files. The ticket, the plan, the notes and the results are all written down, and each step reads what it needs. The context belongs to the work, and no single conversation has to hold it.

**The agent node.** An agent node gets a goal, a place to work and a check that says when it is done. The coding agent runs in its own container, with its own copy of the code. A human decides what it may do. It can be allowed to edit, or only to read. It has a time limit. It receives only the tools and the secrets that the step lists, and the secrets are named, never written out.

**The tools.** A tool is one operation of a service the platform is connected to, such as reading an issue or posting a comment. Each step lists the operations it may call, and nothing else. This keeps an agent's reach as small as its job.

**The model.** Every step picks its own model. A step that plans or reviews can use a strong model. A step that does a routine job can use a cheaper one. A coding step can use a different model from the review that follows it, so the work is not graded by the one who did it.

**The limits.** Every loop has a limit. Every agent has a time limit. A failed step does not leave the run hanging, because the workflow has a place where errors go.

**The human.** Some steps belong to a human. The run pauses until a human decides. This is a node in the workflow like any other, and it is the slowest one.

## The check is the job

The build agent fixes the parts that fail, and then it reports that the pipeline is green. The verdict step ignores this report and checks the pipeline again with plain code, without a model.

We use the same rule for visual checks. We put some mistakes in a button on purpose: a wrong colour, a typo in the label, and a wrong height. The vision models found the colour and the typo, but they all missed the height. So code measures the sizes and compares them with the values in the design.

A check that a tired person performs at midnight is not a check. It is a hope with a timestamp. A real check runs without a person, fails specifically, and is cheap enough to run every time. It also cannot be satisfied by looking finished. An agent optimises for the check, so a weak check teaches it to produce work that passes, not work that is correct.

A check that runs without a person has to run somewhere. So it lands on the environment. Each project gets its own, with the exact runtime, database, credentials and test data that project needs, and nothing is shared between them. The bottleneck is not the model. It is how many trustworthy environments you can stand up, and how quickly a green result in one of them can be believed.

## What the model decides

For every step, we ask one question: does the model decide here, or does the workflow decide?

For some work, we know all the steps in advance. A design-system task is an example. The design gives the values, and the checks are always the same. So we draw every step, and the model only does the work inside each step.

For other work, we do not know the steps in advance. A bug report can concern one file or many files, in the front end or in the back end. So we give the agent a goal, a copy of the code, and a check that tells it when the work is done. The agent chooses how to reach the goal.

The person who draws the workflow still owns the goal, the check that says the work is done, and the way out for a run that cannot finish.

## Shared steps, one small workflow per project

Our first workflow worked well for the design system. When I wanted to use it for a second project, it did not work, because we had built every rule of the first project into its steps.

So we split the workflow into two layers. The first layer contains the steps that every project needs: intake, plan, build, pipeline verdict, review, and finish. The second layer is one short workflow for each project. It does no work itself. It calls the shared steps in order and gives them the settings of the project: the repository, the branch, the checks, and whether it may merge or only open a draft.

Another option was to keep these settings in a file inside each repository. I refused this option, because a repository should not be able to change the rules that apply to it.

A new project does not need new bricks. It needs its own skills, its own workflow built from the same nodes, and its own checks.

## Retries, loops and early stops

When the pipeline fails, the build step tries again, but only a limited number of times. Without a limit, a flaky test and a model that keeps trying can run for a long time and cost a lot of money.

We had a loop that did not stop. The work was finished, but the build started again and marked the ticket as failed. We changed the loop so that it stops on the decision of the review, and each round starts from a clean state.

Before the agent writes any code, a ticket can stop with the result "needs info", for example when no project fits. The ticket then goes to a person, and the run does not fail.

## The cost of a run

We ran the same ticket through the same planning step two times.

The first run was expensive, and most of the cost was waste. The platform sent the whole conversation again on every call. The planner loaded skills that it did not need, and it tried to download a ticket that it already had.

So we added rules around the step: use the ticket that is already in the prompt, explore a little and then write, and load only the skills that the task needs. We also moved to a cheaper model. The second run cost a small part of the first run, and it did the same job. It found the same fix, in the same files.

## Fix the skill, not the code

If I write a skill and let the agent do the job, and I am not satisfied with the result, I should update the skill. I should not judge the code and say that it is not worth it. Every line of code is generated now, at a speed nobody can match by hand. What we need is control, and the skill is where the control is.

When both sides of a review can generate the code, the review turns into an argument about patterns, and less about bugs and good practice. So a shared component should be generated by a workflow. Everybody works on the skills and discusses the ideas. One central agent writes the code.

The review moves from the code to the skill.

## Where the developers are

We gave the platform to the developers very early, and it slowed them down. Each developer already had a coding agent on their own machine. They knew it well, and they had the muscle memory for it. The platform was a new place with new steps.

So we removed the setup. One button runs a workflow on a ticket. Then we added a dashboard and integrations with GitLab, Jira and the other tools that the developers use every day. It was still not enough. The developers did not have the habit of opening the platform's site. They stayed in their coding agent.

So we exposed the platform over MCP. Any client that speaks MCP can build a workflow, start a run, read what happened in each step, and edit a skill or a document. From Claude Code, the developers ran the shared workflows on their tickets. The agent on the platform did the standard work, and they used fewer tokens from their own subscription.

The QA team went further. They run their test plans through a workflow, on dedicated VMs. Running the plan uses no tokens. They spend tokens only to write the plan and to review the result.

A coding agent can manage the platform too. It can write a workflow, test it, read why a run failed and fix the skill that caused it.

## What is left for people

Some things have no automatic check. Whether this is the right feature. Whether a migration that passes every test is still a bad idea. That is where a person belongs, and only there.

Our delivery and our builds became standard. The time we got back went to the work that a workflow does not standardize: the architecture, the security, the ideas behind the implementation, and keeping up with new technology.

The design-system workflow already takes some components from the ticket to the accepted result without any person. It still stops for me when a visual change needs a new reference image, and when code goes into the main branch. I keep these decisions for myself.

The extra buttons from the first ticket passed every step of the platform, and only a review outside the platform found them.

I still read every diff.
