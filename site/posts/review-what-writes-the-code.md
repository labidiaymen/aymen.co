---
title: "Review what writes the code"
date: 2026-12-20
categories: ["ai"]
description: "A check should not be a model's opinion when plain code can decide."
permalink: "/ai/review-what-writes-the-code/"
unlisted: true
---
The first ticket that our agent platform turned into a merge request passed every check. The agent had also changed other buttons, and nobody had asked for that. Only a review outside the platform found it.

An agent writes code faster than a person can read it. Adding reviewers does not change that.

So the review has to move to where the code comes from. For the skill, I wrote about it in [Fix the skill, not the code](/ai/fix-the-skill-not-the-code/). The checks are the other half.

## Let plain code check

A check should not be a model's opinion when plain code can decide.

On our platform, a verdict step reads the result of the pipeline. A review step reads the changes, and it can use a different model from the one that wrote them, so the work is not graded by the one who did it.

When a review outside the platform finds something, the fix should go into a skill or a check. Then the next run does not need that review.

## Keep the decisions

Some things have no automatic check. Whether this is the right feature. Whether a migration that passes every test is still a bad idea.

The design-system workflow already takes some components from the ticket to the accepted result without any person. It still stops for me when a visual change needs a new reference image, and when code goes into the main branch. These are not about reading code. They are about deciding what is right.

Nobody can review all the code now. We can review what writes it.
