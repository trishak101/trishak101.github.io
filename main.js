/* Interactions for Trisha Komitla's portfolio.
   Uses GSAP + ScrollTrigger + Lenis (loaded from a CDN) for scroll motion.
   If they fail to load, or the visitor prefers reduced motion, the site still works without them. */
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const canMove = !reduce && window.gsap && window.ScrollTrigger && window.Lenis;
  root.classList.add(canMove ? "motion" : "no-motion");

  /* Smooth, weighted scrolling */
  let lenis = null;
  if (canMove) {
    gsap.registerPlugin(ScrollTrigger);
    lenis = new Lenis({ lerp: 0.09, anchors: { offset: -90 } });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* Scroll progress bar + nav shadow */
  const bar = $(".progress"), nav = $(".nav");
  function onScroll() {
    const p = root.scrollTop / Math.max(1, root.scrollHeight - root.clientHeight);
    if (bar) bar.style.transform = `scaleX(${p})`;
    if (nav) nav.classList.toggle("scrolled", root.scrollTop > 20);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Count-up numbers (plain numbers like 31.8M, $597K, 50+, 1,000) */
  function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = 1;
    const txt = el.textContent.trim();
    const m = txt.match(/^([^\d]*)([\d][\d,]*\.?\d*)(.*)$/);
    if (!m || /\d/.test(m[3]) || reduce) return;
    const [, pre, numStr, post] = m;
    const target = parseFloat(numStr.replace(/,/g, ""));
    const dec = (numStr.split(".")[1] || "").length;
    const comma = numStr.includes(",");
    const t0 = performance.now(), dur = 1400;
    const fmt = (v) => {
      let s = v.toFixed(dec);
      if (comma) s = Number(s).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
      return pre + s + post;
    };
    (function tick(t) {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = fmt(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick); else el.textContent = txt;
    })(t0);
  }

  /* Reveal on scroll */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      $$(".count", en.target).forEach(countUp);
      if (en.target.classList.contains("count")) countUp(en.target);
      io.unobserve(en.target);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  $$(".reveal").forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 60}ms`; io.observe(el); });
  $$(".count").forEach((el) => { if (!el.closest(".reveal")) io.observe(el); });

  if (canMove) {
    /* 0: name letters drop in, then the intro zooms away as you scroll */
    const name = $(".name");
    if (name) {
      $$(".ln", name).forEach((ln) => { ln.innerHTML = [...ln.textContent].map((c) => `<span class="ch">${c}</span>`).join(""); });
      gsap.from(".name .ch", { yPercent: 110, rotate: 10, opacity: 0, stagger: 0.035, duration: 1.1, ease: "expo.out", delay: 0.1 });
      gsap.from([".intro .status", ".intro-sub", ".intro .actions"], { y: 24, opacity: 0, stagger: 0.12, duration: 0.9, ease: "power3.out", delay: 0.6 });
      gsap.to(".name", { scale: 1.8, opacity: 0, ease: "none", scrollTrigger: { trigger: ".intro", start: "top top", end: "bottom top", scrub: true } });
      // fromTo with explicit start values: scrolling back up always returns them fully visible
      gsap.fromTo([".intro .status", ".intro-sub", ".intro .actions", ".scroll-hint"], { y: 0, opacity: 1 },
        { y: -60, opacity: 0, ease: "none", immediateRender: false, scrollTrigger: { trigger: ".intro", start: "top top", end: "60% top", scrub: true } });
    }

    /* 10: aurora glow drifts behind the name; the cherry glow follows the cursor */
    const intro = $(".intro"), glows = $$(".intro .glow");
    if (intro && glows.length === 3) {
      let tx = 0.3, ty = 0.35, x = 0.3, y = 0.35, t = 0, onScreen = true;
      intro.addEventListener("pointermove", (e) => { const r = intro.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; });
      intro.addEventListener("pointerleave", () => { tx = 0.3; ty = 0.35; });
      new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; }).observe(intro);
      gsap.ticker.add(() => {
        if (!onScreen) return;
        t += 0.008; x += (tx - x) * 0.05; y += (ty - y) * 0.05;
        const W = intro.clientWidth, H = intro.clientHeight;
        const s = glows.map((g) => g.offsetWidth / 2);
        glows[0].style.transform = `translate(${x * W - s[0]}px,${y * H - s[0]}px)`;
        glows[1].style.transform = `translate(${W * 0.5 + Math.cos(t) * W * 0.25 - s[1]}px,${H * 0.5 + Math.sin(t * 1.3) * H * 0.2 - s[1]}px)`;
        glows[2].style.transform = `translate(${W * 0.5 + Math.sin(t * 0.7) * W * 0.3 - s[2]}px,${H * 0.5 + Math.cos(t) * H * 0.25 - s[2]}px)`;
      });
    }

    /* A: marquee speeds up and leans with scroll speed */
    $$(".vel-line").forEach((line) => {
      const dir = +line.dataset.dir;
      let x = dir > 0 ? 0 : -line.scrollWidth / 2, speed = 1;
      gsap.ticker.add(() => {
        const v = lenis.velocity || 0;
        speed += ((1 + Math.abs(v) * 0.3) - speed) * 0.1;
        x -= speed * dir * 0.7;
        const w = line.scrollWidth / 2;
        if (x < -w) x += w;
        if (x > 0) x -= w;
        line.style.transform = `translate3d(${x}px,0,0) skewX(${gsap.utils.clamp(-12, 12, -v * 0.45)}deg)`;
      });
    });

    /* C: work section pins and the projects slide sideways (desktop and tablet only) */
    ScrollTrigger.matchMedia({
      "(min-width: 761px)": function () {
        const track = $(".hz-track");
        if (!track) return;
        const dist = () => track.scrollWidth - innerWidth;
        const hz = gsap.to(track, { x: () => -dist(), ease: "none",
          scrollTrigger: { trigger: ".work", pin: true, scrub: 1, end: () => "+=" + dist(), invalidateOnRefresh: true } });
        $$(".pcard-img img").forEach((img) => {
          if (img.closest(".fit-contain")) return;
          gsap.fromTo(img, { xPercent: -7 }, { xPercent: 7, ease: "none",
            scrollTrigger: { trigger: img.closest(".pcard"), containerAnimation: hz, start: "left right", end: "right left", scrub: true } });
        });
      },
    });

    /* E: a cherry circle grows to fill the screen and reveals the contact section */
    if ($(".contact-circle")) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: ".contact", start: "top top", end: "bottom bottom", scrub: true } });
      tl.to(".contact-circle", { clipPath: "circle(75% at 50% 50%)", ease: "none", duration: 1 })
        .from(".contact-circle h2", { scale: 0.6, ease: "none", duration: 1 }, 0)
        .from([".contact-circle > p", ".contact-circle .actions", ".contact-links"], { y: 30, opacity: 0, stagger: 0.1, duration: 0.3 }, 0.6);
    }

    window.addEventListener("load", () => ScrollTrigger.refresh());
  }

  /* Magnetic buttons */
  if (fine && !reduce) {
    $$(".magnetic").forEach((b) => {
      b.addEventListener("mousemove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
      });
      b.addEventListener("mouseleave", () => { b.style.transform = ""; });
    });

    /* 3D tilt on cards */
    $$(".tilt").forEach((c) => {
      c.addEventListener("mousemove", (e) => {
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        c.style.transform = `perspective(900px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-4px)`;
      });
      c.addEventListener("mouseleave", () => { c.style.transform = ""; });
    });
  }

  /* Copy email */
  const toast = $(".toast");
  $$(".copy").forEach((b) => {
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); toast.textContent = "Email copied. Talk soon!"; }
      catch (e) { toast.textContent = b.dataset.copy; }
      toast.classList.add("on");
      setTimeout(() => toast.classList.remove("on"), 2200);
    });
  });

  /* TL;DR: swap the full case study for the 60-second pitch */
  const tl = $(".tldr-btn"), pitch = $("#pitch");
  if (tl && pitch) {
    tl.addEventListener("click", () => {
      const on = !document.body.classList.contains("is-tldr");
      document.body.classList.toggle("is-tldr", on);
      pitch.hidden = !on;
      tl.setAttribute("aria-pressed", on);
      if (lenis) { lenis.scrollTo(0, { immediate: true }); } else { window.scrollTo(0, 0); }
      if (window.ScrollTrigger) ScrollTrigger.refresh();
      if (on && canMove) {
        gsap.fromTo(".pitch", { y: 30, opacity: 0, scale: .98 }, { y: 0, opacity: 1, scale: 1, duration: .6, ease: "power3.out" });
        gsap.fromTo(".pitch-row", { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: .08, duration: .6, ease: "power3.out", delay: .15 });
      }
    });
  }

  /* Case pages: cover parallax + section highlight */
  const cover = $(".cover img");
  if (cover && !reduce && !cover.closest(".fit-wide, .fit-contain")) {
    window.addEventListener("scroll", () => {
      const r = cover.parentElement.getBoundingClientRect();
      const k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      cover.style.transform = `translateY(${(k * -40).toFixed(1)}px)`;
    }, { passive: true });
  }
  const links = $$(".toc a");
  if (links.length) {
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const so = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => a.classList.remove("active"));
        const a = map.get(en.target.id);
        if (a) a.classList.add("active");
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    $$(".block").forEach((b) => so.observe(b));
  }
})();
