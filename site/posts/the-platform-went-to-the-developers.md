---
title: "We took the platform to the developers"
date: 2026-12-11
categories: ["ai"]
description: "The developers did not have the habit of opening the platform. So we exposed it over MCP, and they started using it from Claude Code."
permalink: "/ai/we-took-the-platform-to-the-developers/"
unlisted: true
---
When we started building our agent workflow platform, we gave it to the developers very early. We gave them the tool and let them do the work.

It slowed them down.

Each developer already had a coding agent on their own machine. They knew it well, and they had the muscle memory for it. The platform was a new place with new steps. After some time, some of them asked whether it was worth it, compared with a coding agent subscription.

## We removed the setup

The first version asked a lot from a new user. You wrote the plan, ran a step by hand, and looked at what it did. Only then did you understand the workflow.

A developer who is not convinced yet should not have to learn the setup. So we made one button that runs a workflow on a ticket.

## We connected the tools they use

Then we added a dashboard, a timer, and integrations with GitLab, Jira and the other tools that the developers use every day.

It was still not enough. The developers did not have the habit of opening the platform's site. They stayed in their coding agent.

## We moved into their coding agent

So we exposed the platform over MCP, and the developers started using it from Claude Code.

That is when they saw what it could do. From Claude Code, they ran the shared workflows on their tickets. The agent on the platform did the standard work, and they used fewer tokens from their own Claude Code subscription.

The QA team went further. They run their test plans through a workflow, on dedicated VMs. Running the plan uses no tokens. They spend tokens only to write the plan and to review the result.

## What changed

Our delivery and our builds became standard.

The time we got back went to the work that a workflow does not standardize: the architecture, the security, the ideas behind the implementation, and keeping up with new technology.

The developers never had to leave Claude Code.
