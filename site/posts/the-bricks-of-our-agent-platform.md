---
title: "The bricks of an agent platform"
seoTitle: "The building blocks of an AI agent platform"
date: 2026-12-11
categories: ["ai"]
series: "Agent-native delivery"
unlisted: true
cover: "/images/bricks-cover.png"
description: "An agent platform is built from a few simple pieces. Here they are, one by one."
permalink: "/ai/the-bricks-of-our-agent-platform-3b8e5a17/"
---
An agent platform is built from a few bricks. Here is each one, and what it does.

## The skill

A skill is a short file that tells an agent how to do one kind of job. It holds the rules for that job in plain text, the same way you would explain it to a new colleague.

The agent reads a skill only when the job needs it. So the rules are always available, and the agent does not carry them in every conversation.

## The workflow

A workflow is the path a piece of work takes. Each step is a node, and the arrows between the nodes decide what happens next.

A node can be plain code, a call to a model, or a full coding agent. The path is drawn by a person, so it is always clear where a piece of work is and why it stopped.

## The file system

An agent forgets. A long conversation fills up, and what was said at the start gets lost.

So the context lives in files. The ticket, the plan, the notes and the results are written to a folder, and each step reads what it needs from there. The context belongs to the work, and no single conversation has to hold it.

## The agent node

An agent node is a step where an agent does the work. It gets a goal, a place to work and a check that says when it is done. How it gets there is its own choice.

The agent can save what it learns to the file system and recall it later. A fix it found or a decision it made does not disappear when the conversation ends.

## The check

A check is a step that answers one question: is the work done, yes or no. It is plain code, with no model in it. It measures, and it does not ask the agent for its opinion.

## The person

Some steps belong to a person. A person receives the result and decides whether it goes on. This is a node in the workflow like any other, and it is the slowest one.

## One set of bricks

A new project does not need new bricks. It needs its own skills, its own workflow built from the same nodes, and its own checks.
