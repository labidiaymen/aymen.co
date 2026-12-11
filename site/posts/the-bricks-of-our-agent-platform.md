---
title: "The bricks of an agent platform"
seoTitle: "The building blocks of an AI agent platform"
date: 2026-12-11
categories: ["ai"]
series: "Agent-native delivery"
unlisted: true
cover: "/images/bricks-cover.png"
description: "An agent platform is built from a few simple pieces. Here they are, one by one."
permalink: "/ai/the-bricks-of-an-agent-platform-3b8e5a17/"
---
An agent platform is built from a few bricks. Here is each one, and what it does.

## The workflow

A workflow is the path a piece of work takes. Each step is a node, and the arrows between the nodes decide what happens next. A ticket comes in at one end, and a draft merge request comes out at the other.

A node can be plain code, a call to a model, a chat agent or a full coding agent. Some nodes only decide, such as a condition, a switch or a filter that picks from a list without asking a model. Others repeat work, such as a loop with a limit, or a step that runs once for each item in a list. A node can also wait for a date, call another workflow, or send a message to a conversation.

The path is drawn by a person, so it is always clear where a piece of work is and why it stopped.

## The skill

A skill is a short file that tells an agent how to do one kind of job. It holds the rules for that job in plain text, the same way you would explain it to a new colleague. How we write a commit message is a skill. So is how we answer a review comment.

Skills live in folders, grouped by project. A step lists the folders it wants, and the agent finds the skills there. It reads a skill only when the job needs it. So the rules are always available, and the agent does not carry them in every conversation.

## The file system

An agent forgets. A long conversation fills up, and what was said at the start gets lost.

So the context lives in files. The platform keeps documents in folders, and they can be searched by meaning, not only by name. A step can look up what it needs, and an agent can read a document and change one section of it. The ticket, the plan, the notes and the results are all written down there, and each step reads what it needs. The context belongs to the work, and no single conversation has to hold it.

## The agent node

An agent node is a step where an agent does the work. It gets a goal, a place to work and a check that says when it is done. How it gets there is its own choice.

The coding agent runs in its own container, with its own copy of the code. A person decides what it may do. It can be allowed to edit, or only to read. It has a time limit. It receives only the tools and the secrets that the step lists, and the secrets are named, never written out.

The agent can save what it learns to the file system and recall it later. It can write notes and screenshots to a folder, and when the step ends the platform stores them with the run. A fix it found or a decision it made does not disappear when the conversation ends.

## The tools

An agent acts through tools. A tool is one operation of a service the platform is connected to, such as reading an issue or posting a comment.

Each step lists the operations it may call, and nothing else. A step that only reads gets the reading operations. This keeps an agent's reach as small as its job.

## The model

Every step picks its own model. A step that plans or reviews can use a strong model. A step that does a routine job can use a cheaper one. A coding step can use a different model from the review that follows it, so the work is not graded by the one who did it.

## The check

A check is a step that answers one question: is the work done, yes or no. It is plain code, with no model in it. It measures, and it does not ask the agent for its opinion.

## The limits

Every loop has a limit. Every agent has a time limit. A failed step does not leave the run hanging, because the workflow has a place where errors go. A run can also stop early on purpose, for example when a ticket lacks the information to start, and it then goes to a person instead of failing.

## The person

Some steps belong to a person. The run pauses until a person decides, and a person can approve or reject. This is a node in the workflow like any other, and it is the slowest one.

## One set of bricks

A new project does not need new bricks. It needs its own skills, its own workflow built from the same nodes, and its own checks.
