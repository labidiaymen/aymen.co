---
layout: layouts/base.njk
title: "About"
description: "About Aymen Labidi, Architect & Engineering Manager at Inetum and founder of Nuraly."
permalink: /about/
# Nunjucks runs first so the Where to start list reads the same picks as the
# home page; the prose below has no {{ }} or {% %} of its own.
templateEngineOverride: njk,md
---

<section class="container page about-page">
<header class="page-head about-head">
<img class="about-photo" src="/images/avatar.jpg" alt="" width="128" height="128">
<div>
<h1>Aymen Labidi</h1>
<p class="about-role">Architect &amp; Engineering Manager at Inetum · Founder of Nuraly</p>
</div>
</header>
<div class="prose about-prose">

I'm **Aymen Labidi**, Architect & Engineering Manager at **[Inetum](https://www.inetum.com/)**, where I lead a team of 20, and founder of **Nuraly**. I work on what it actually takes to run **AI agents in production**, beyond the demo. On the side I build [Lumen](https://github.com/lumen-lang-org/lumen), a language that compiles TypeScript syntax to native binaries, and [Sustain](https://github.com/sustainland/sustain), a framework that barely uses dependencies.

How my work grew, from a five-day mission to a team of 20, is on the [Work](/work/) page.

## Reading

<ul class="about-shelf">
{%- for item in books | limit(6) %}
<li><a href="/reading/" tabindex="-1" aria-hidden="true"><img src="{{ item.cover }}" alt="" width="200" height="300" loading="lazy"></a></li>
{%- endfor %}
</ul>

What is on my shelf, on the [Reading](/reading/) page.

## Events

<div class="events">
{%- for e in events %}{% set label = e.name + " " + e.year %}{% set n = e.photos | length %}{% set gid = "gallery-" + loop.index %}
<section class="event">
<p class="event-name">{{ label }}</p>
<p class="event-role">{{ e.role }}{% if e.location %} in {{ e.location }}{% endif %} · {{ n }} photos</p>
<ul class="event-grid">
{%- for ph in e.photos %}
<li><a class="event-thumb" href="{{ ph }}" data-gallery="{{ gid }}" data-index="{{ loop.index0 }}" aria-label="Open photo {{ loop.index }} of {{ n }} from {{ label }}"><img src="{{ ph }}" alt="{% if loop.first %}Aymen Labidi at {{ label }}{% else %}{{ label }}, photo {{ loop.index }} of {{ n }}{% endif %}" loading="lazy"></a></li>
{%- endfor %}
</ul>
<dialog class="event-gallery" id="{{ gid }}" aria-label="Photos from {{ label }}">
<div class="eg-stage">
{%- for ph in e.photos %}
<figure class="eg-slide" hidden><img src="{{ ph }}" alt="{% if loop.first %}Aymen Labidi at {{ label }}{% else %}{{ label }}, photo {{ loop.index }} of {{ n }}{% endif %}" loading="lazy"></figure>
{%- endfor %}
</div>
<div class="eg-bar">
<span class="eg-title">{{ label }}</span>
<button type="button" class="eg-btn" data-eg="prev" aria-label="Previous photo">&larr;</button>
<span class="eg-count" aria-live="polite">1 / {{ n }}</span>
<button type="button" class="eg-btn" data-eg="next" aria-label="Next photo">&rarr;</button>
<button type="button" class="eg-btn eg-close" data-eg="close" aria-label="Close">Close</button>
</div>
</dialog>
</section>
{%- endfor %}
</div>

<script>
(function () {
  /* Each photo opens the event's full-screen viewer at that photo. Without
     JavaScript a photo is a plain link to the full image. */
  document.querySelectorAll(".event-gallery").forEach(function (box) {
    if (!box.showModal) return;
    var slides = Array.prototype.slice.call(box.querySelectorAll(".eg-slide"));
    var count = box.querySelector(".eg-count");
    var at = 0;
    function show(i) {
      at = (i + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.hidden = k !== at; });
      count.textContent = (at + 1) + " / " + slides.length;
    }
    document.querySelectorAll('[data-gallery="' + box.id + '"]').forEach(function (link) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        show(+link.getAttribute("data-index"));
        box.showModal();
      });
    });
    box.querySelector('[data-eg="prev"]').addEventListener("click", function () { show(at - 1); });
    box.querySelector('[data-eg="next"]').addEventListener("click", function () { show(at + 1); });
    box.querySelector('[data-eg="close"]').addEventListener("click", function () { box.close(); });
    box.addEventListener("click", function (e) { if (e.target === box || e.target.classList.contains("eg-stage") || e.target.classList.contains("eg-slide")) box.close(); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); show(at + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); show(at - 1); }
    });
    var x0 = null;
    box.addEventListener("pointerdown", function (e) { x0 = e.clientX; });
    box.addEventListener("pointerup", function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1));
    });
  });
})();
</script>

## Where to start
{% for url in picks.startHere %}{% for post in collections.posts %}{% if post.url == url %}
- [{{ post.data.title }}]({{ post.url }})
{%- endif %}{% endfor %}{% endfor %}

More in [Writing](/blog/) and [Projects](/projects/).

## Elsewhere

- GitHub: [github.com/labidiaymen](https://github.com/labidiaymen)
- LinkedIn: [labidi-aymen](https://www.linkedin.com/in/labidi-aymen/)
- X: [@labidiaymen](https://x.com/labidiaymen)
- Email: [labidi@aymen.co](mailto:labidi@aymen.co)

If you want to talk architecture, agents, or anything on this blog, my inbox is open.

</div>
</section>
