---
layout: layouts/base.njk
title: "About"
description: "About Aymen Labidi, Architect & Engineering Manager at Inetum and founder of Nuraly."
permalink: /about/
# Nunjucks runs first so the Where to start list reads the same picks as the
# home page; the prose below has no {{ }} or {% %} of its own.
templateEngineOverride: njk,md
---

<section class="container page">
<header class="page-head">
<h1>About</h1>
</header>
<div class="prose about-prose">

<img class="about-photo" src="/images/avatar.jpg" alt="Aymen Labidi" width="128" height="128">

I'm **Aymen Labidi**, Architect & Engineering Manager at **[Inetum](https://www.inetum.com/)**, where I lead a team of 20, and founder of **Nuraly**. A Tunisian engineer who has been building for the web and starting things for over a decade.

My work sits at the intersection of engineering and shipping: designing systems, leading a team of 20 engineers, and figuring out what it actually takes to run **AI agents in production**, beyond the demo. On the side I build languages and frameworks that favor speed and minimal dependencies: [Lumen](https://github.com/lumen-lang-org/lumen), a statically typed language with TypeScript syntax that compiles to native binaries and WebAssembly, and [Sustain](https://github.com/sustainland/sustain), a framework that barely uses dependencies.

## Where to start
{% for url in picks.startHere %}{% for post in collections.posts %}{% if post.url == url %}
- [{{ post.data.title }}]({{ post.url }})
{%- endif %}{% endfor %}{% endfor %}

More in [Writing](/blog/) and [Projects](/projects/).

## Events

<ul class="event-cards">
{%- for e in events %}
<li class="event-card">
{%- if e.photo %}<img class="event-photo" src="{{ e.photo }}" alt="Aymen Labidi at {{ e.name }} {{ e.year }}" loading="lazy">{% else %}<div class="event-photo event-photo-empty" aria-hidden="true"><span>{{ e.name }}</span></div>{% endif %}
<p class="event-name">{{ e.name }} {{ e.year }}</p>
<p class="event-role">{{ e.role }}</p>
</li>
{%- endfor %}
</ul>

## Elsewhere

- GitHub: [github.com/labidiaymen](https://github.com/labidiaymen)
- LinkedIn: [labidi-aymen](https://www.linkedin.com/in/labidi-aymen/)
- X: [@labidiaymen](https://x.com/labidiaymen)
- Email: [labidi@aymen.co](mailto:labidi@aymen.co)

If you want to talk architecture, agents, or anything on this blog, my inbox is open.

</div>
</section>
