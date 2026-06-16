const SVG_URL = "Frame.svg";
const RED = "#B01626";
const HOT_RED = "#ff263d";

const SELECTORS = {
  camera: "#camera",
  logoMount: "#logoMount",
  fragmentLayer: "#fragmentLayer",
  title: "#clanTitle",
  tagline: "#tagline",
};

const state = {
  particles: [],
  raf: null,
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const random = (min, max) => min + Math.random() * (max - min);

document.addEventListener("DOMContentLoaded", init);

async function init() {
  if (!window.gsap) {
    throw new Error("GSAP failed to load.");
  }

  registerEases();
  registerEffects();
  prepareText();
  setupParticleField();
  createSparks(120);
  createFragments(260);

  const logo = await loadLogo();
  const analysis = analyzeLogoPaths(logo.svg);
  prepareLogoForAnimation(analysis);
  createPetalClones(analysis);
  buildCinematicTimeline(logo, analysis);
}

function registerEases() {
  gsap.registerEase("gravity.out", (p) => 1 - Math.pow(1 - p, 4.8));
  gsap.registerEase("spiral.inOut", (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2));
  gsap.registerEase("heartbeat", (p) => {
    const beat = Math.sin(p * Math.PI);
    return beat * beat * (1 - p * 0.18);
  });
}

function registerEffects() {
  gsap.registerEffect({
    name: "shake",
    effect: (targets, config) => {
      const keyframes = Array.from({ length: config.steps }, (_, index) => {
        const falloff = 1 - index / config.steps;
        return {
          x: random(-config.x, config.x) * falloff,
          y: random(-config.y, config.y) * falloff,
          rotation: random(-config.rotation, config.rotation) * falloff,
          duration: config.duration,
        };
      });

      keyframes.push({ x: 0, y: 0, rotation: 0, duration: config.duration * 2 });

      return gsap.to(targets, {
        keyframes,
        ease: "none",
        clearProps: "x,y,rotation",
      });
    },
    defaults: { x: 8, y: 5, rotation: 0.16, duration: 0.03, steps: 8 },
  });
}

async function loadLogo() {
  const mount = document.querySelector(SELECTORS.logoMount);
  const response = await fetch(SVG_URL);
  const markup = await response.text();

  mount.innerHTML = markup;
  const svg = mount.querySelector("svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "TNX Clan logo");

  return { mount, svg };
}

function analyzeLogoPaths(svg) {
  const paths = gsap.utils.toArray(svg.querySelectorAll("path"));
  const center = getSvgCenter(svg);

  const entries = paths.map((path, index) => {
    const box = path.getBBox();
    const fill = path.getAttribute("fill") || RED;
    const normalizedFill = normalizeColor(fill);
    const length = path.getTotalLength();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const area = box.width * box.height;

    path.dataset.index = index;
    path.dataset.fill = fill;
    path.dataset.length = length;
    path.dataset.cx = cx;
    path.dataset.cy = cy;

    return { path, index, box, fill, normalizedFill, length, cx, cy, area };
  });

  const red = entries.filter((entry) => entry.normalizedFill === RED.toLowerCase());
  const black = entries.filter((entry) => entry.normalizedFill !== RED.toLowerCase());
  const xSlash = red.filter((entry) => entry.box.x > center.x - 30 && entry.box.y > 300 && entry.box.width > 420);
  const rose = red.filter((entry) => !xSlash.includes(entry));
  const leftLetters = black.filter((entry) => entry.cx < center.x + 80);
  const rightLetters = black.filter((entry) => entry.cx >= center.x + 80);

  return {
    svg,
    center,
    entries,
    all: entries.map((entry) => entry.path),
    red: red.map((entry) => entry.path),
    black: black.map((entry) => entry.path),
    rose: rose.map((entry) => entry.path),
    xSlash: xSlash.map((entry) => entry.path),
    leftLetters: leftLetters.map((entry) => entry.path),
    rightLetters: rightLetters.map((entry) => entry.path),
    petalClones: [],
  };
}

function prepareLogoForAnimation(analysis) {
  analysis.entries.forEach((entry) => {
    const isBlack = entry.normalizedFill === "black";

    entry.path.classList.add("draw-path");
    gsap.set(entry.path, {
      fill: "transparent",
      opacity: 0,
      stroke: isBlack ? "rgba(245,240,234,0.72)" : HOT_RED,
      strokeWidth: isBlack ? 2.25 : 3.2,
      strokeDasharray: entry.length,
      strokeDashoffset: entry.length,
      filter: isBlack ? "blur(9px)" : "blur(4px)",
      transformOrigin: "50% 50%",
    });
  });
}

function createPetalClones(analysis) {
  analysis.petalClones = analysis.rose.map((path, index) => {
    const clone = path.cloneNode(true);
    const origin = getPetalOrigin(index, analysis.rose.length);

    clone.classList.add("petal-clone");
    path.parentNode.insertBefore(clone, path);

    gsap.set(clone, {
      fill: RED,
      stroke: "rgba(255,38,61,0.5)",
      strokeWidth: 1.4,
      opacity: 0,
      x: origin.x,
      y: origin.y,
      z: origin.z,
      scale: origin.scale,
      rotation: origin.rotation,
      filter: `blur(${origin.blur}px)`,
      transformOrigin: "50% 50%",
    });

    return clone;
  });
}

function buildCinematicTimeline(logo, analysis) {
  const xBolts = gsap.utils.toArray(".lightning-x path");

  prepareLightningPaths(xBolts);
  gsap.set(logo.mount, { opacity: 0, scale: 0.92, y: 12 });
  gsap.set(".fragment", getFragmentBirthVars());

  const tl = gsap.timeline({ defaults: { ease: "power4.out" } });

  tl.addLabel("anticipation", 0)
    .set(".intro", { backgroundColor: "#000" }, "anticipation")
    .fromTo(".fog", { opacity: 0.025 }, { opacity: 0.09, duration: 1.2, stagger: 0.12, ease: "sine.inOut" }, "anticipation+=0.15")
    .addLabel("heartbeat", 0.8)
    .fromTo(".distant-pulse", { opacity: 0, scale: 0.08 }, { opacity: 0.32, scale: 0.58, duration: 0.26, ease: "heartbeat" }, "heartbeat")
    .to(".distant-pulse", { opacity: 0, scale: 1.08, duration: 0.5, ease: "power4.out" }, "heartbeat+=0.2")
    .to(".fog", { opacity: 0.14, duration: 0.36, stagger: 0.06 }, "heartbeat+=0.05")
    .to(".fog", { opacity: 0.075, duration: 0.44, ease: "power2.out" }, "heartbeat+=0.38")
    .addLabel("seed", 1.5)
    .fromTo(".seed-spark", { opacity: 0, x: "-28vw", y: "7vh", scale: 0.58 }, { opacity: 1, x: "-18vw", y: "4vh", scale: 0.85, duration: 0.42, ease: "power2.out" }, "seed")
    .to(".seed-spark span", { opacity: 0.76, duration: 0.24, ease: "power2.out" }, "seed+=0.08")
    .to(".seed-spark", { x: 0, y: 0, scale: 1.26, duration: 0.18, ease: "expo.in" }, "seed+=0.42")
    .addLabel("birth", 2.0)
    .to(".seed-spark", { opacity: 0, scale: 0.2, duration: 0.08, ease: "power2.out" }, "birth")
    .to(".seed-spark span", { opacity: 0, duration: 0.08 }, "birth")
    .fromTo(".bloom-center", { opacity: 0.42, scale: 0.08 }, { opacity: 0, scale: 0.78, duration: 0.54, ease: "expo.out" }, "birth")
    .add(() => burstSparks(24, 46, 54, 0.46), "birth+=0.01")
    .to(".fragment", getFragmentExplosionVars(), "birth")
    .addLabel("spiral", 2.8)
    .to(".fragment", getFragmentOrbitVars(), "spiral")
    .to(".fog", { opacity: 0.18, duration: 0.7, stagger: 0.08, ease: "sine.inOut" }, "spiral+=0.12")
    .addLabel("collapse", 3.28)
    .to(".fragment", getFragmentCollapseVars(), "collapse")
    .addLabel("assemble", 3.5)
    .to(logo.mount, { opacity: 1, scale: 0.965, y: 0, duration: 0.12 }, "assemble")
    .to(analysis.petalClones, {
      opacity: 1,
      x: 0,
      y: 0,
      z: 0,
      scale: 1,
      rotation: 0,
      filter: "blur(0px)",
      duration: 0.92,
      stagger: { each: 0.045, from: "center" },
      ease: "gravity.out",
    }, "assemble")
    .to(logo.mount, { scale: 0.992, duration: 0.94, ease: "expo.out" }, "assemble")
    .to(".fragment", { opacity: 0, scale: 0, duration: 0.62, stagger: { each: 0.002, from: "center" }, ease: "power3.out" }, "assemble+=0.2")
    .addLabel("forge", 4.3)
    .to(analysis.petalClones, { opacity: 0.1, duration: 0.32, ease: "power2.out" }, "forge-=0.12")
    .to(analysis.rose, {
      opacity: 1,
      strokeDashoffset: 0,
      filter: "blur(0px)",
      duration: 0.7,
      stagger: { each: 0.035, from: "center" },
      ease: "power4.out",
    }, "forge")
    .to(analysis.rose, {
      fill: RED,
      strokeWidth: 1.1,
      duration: 0.44,
      stagger: 0.018,
      ease: "power3.out",
    }, "forge+=0.46")
    .to(".fog", { opacity: 0.24, duration: 0.42, stagger: 0.04 }, "forge+=0.08")
    .fromTo(".bloom-center", { opacity: 0.42, scale: 0.18 }, { opacity: 0, scale: 1.05, duration: 0.7, ease: "expo.out" }, "forge+=0.38")
    .add(() => burstSparks(20, 40, 60, 0.46), "forge+=0.5")
    .addLabel("silence", 5.0)
    .to([analysis.rose, analysis.petalClones], { filter: "blur(0px)", duration: 0.18 }, "silence")
    .to(".fog", { opacity: 0.085, duration: 0.4, ease: "power3.out" }, "silence")
    .to(".bloom-center", { opacity: 0, duration: 0.18 }, "silence")
    .addLabel("strike", 5.5)
    .to(".lightning-x", { opacity: 1, duration: 0.02 }, "strike")
    .to(xBolts, { strokeDashoffset: 0, duration: 0.34, stagger: 0.035, ease: "expo.out" }, "strike")
    .to([...analysis.xSlash, ...analysis.rightLetters], {
      opacity: 1,
      strokeDashoffset: 0,
      filter: "blur(0px)",
      fill: "transparent",
      stroke: (index, path) => (normalizeColor(path.dataset.fill) === "black" ? "rgba(245,240,234,0.68)" : HOT_RED),
      strokeWidth: 1.15,
      duration: 0.52,
      stagger: { each: 0.04, from: "center" },
      ease: "expo.out",
    }, "strike+=0.02")
    .fromTo(".shockwave", { opacity: 0.72, scale: 0.1 }, { opacity: 0, scale: 2.2, duration: 0.74, ease: "expo.out" }, "strike+=0.02")
    .fromTo(".bloom-center", { opacity: 0.82, scale: 0.24 }, { opacity: 0, scale: 1.76, duration: 0.72, ease: "expo.out" }, "strike")
    .add(() => burstSparks(54, 34, 70, 0.78), "strike+=0.03")
    .add(() => gsap.effects.shake(SELECTORS.camera, { x: 13, y: 7, rotation: 0.25, steps: 10 }), "strike+=0.01")
    .to(".lightning-x", { opacity: 0, duration: 0.46, ease: "power3.out" }, "strike+=0.38")
    .addLabel("emblem", 6.0)
    .to(analysis.all, {
      fill: (index, path) => path.dataset.fill,
      stroke: (index, path) => (normalizeColor(path.dataset.fill) === "black" ? "rgba(176,22,38,0.58)" : HOT_RED),
      strokeWidth: (index, path) => (normalizeColor(path.dataset.fill) === "black" ? 0.65 : 0),
      duration: 0.42,
      ease: "power2.out",
    }, "emblem")
    .to(analysis.petalClones, { opacity: 0, duration: 0.36, ease: "power2.out" }, "emblem")
    .to(logo.mount, {
      filter: "drop-shadow(0 0 14px rgba(255,38,61,.44)) drop-shadow(0 0 44px rgba(176,22,38,.38))",
      duration: 0.58,
      ease: "power3.out",
    }, "emblem")
    .add(() => logo.mount.classList.add("is-breathing"), "emblem+=0.58")
    .addLabel("letters", 6.5)
    .to(".volumetric-rays", { opacity: 0.36, x: 0, duration: 0.68, stagger: 0.08, ease: "expo.out" }, "letters")
    .fromTo(logo.mount, { scale: 0.986 }, { scale: 1.006, duration: 0.85, ease: "expo.out" }, "letters")
    .to(analysis.leftLetters, {
      opacity: 1,
      strokeDashoffset: 0,
      filter: "blur(0px)",
      duration: 0.62,
      stagger: 0.08,
      ease: "expo.out",
    }, "letters")
    .to(analysis.leftLetters, { fill: (index, path) => path.dataset.fill, duration: 0.34, ease: "power2.out" }, "letters+=0.46")
    .addLabel("title", 6.5)
    .to(SELECTORS.title, { opacity: 1, duration: 0.05 }, "title")
    .to(`${SELECTORS.title} span`, {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      filter: "blur(0px)",
      duration: 0.66,
      stagger: 0.045,
      ease: "expo.out",
    }, "title+=0.02")
    .addLabel("tagline", 7.0)
    .to(SELECTORS.tagline, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.78, ease: "power4.out" }, "tagline")
    .addLabel("hold", 7.75)
    .to(logo.mount, { scale: 1.012, duration: 1.8, yoyo: true, repeat: 1, ease: "sine.inOut" }, "hold")
    .to(".bloom-center", { opacity: 0.1, scale: 0.82, duration: 1.6, yoyo: true, repeat: 1, ease: "sine.inOut" }, "hold")
    .to(".fog", { opacity: 0.18, duration: 1.8, yoyo: true, repeat: 1, stagger: 0.16, ease: "sine.inOut" }, "hold")
    .addLabel("fade", 9.35)
    .to(".blackout", { opacity: 1, duration: 1.25, ease: "power2.inOut" }, "fade");
}

function prepareLightningPaths(paths) {
  paths.forEach((path) => {
    const length = path.getTotalLength();
    gsap.set(path, {
      strokeDasharray: length,
      strokeDashoffset: length,
    });
  });
}

function createFragments(count) {
  const layer = document.querySelector(SELECTORS.fragmentLayer);
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < count; index += 1) {
    const node = document.createElement("i");
    const angle = index * 0.42 + random(-0.26, 0.26);
    const explosionRadius = random(16, 42);
    const orbitRadius = random(11, 34);
    const collapseRadius = random(0.4, 5.8);

    node.className = "fragment";
    node.style.setProperty("--w", `${random(3, 12)}px`);
    node.style.setProperty("--h", `${random(1.5, 7)}px`);
    node.style.setProperty("--blur", `${random(0, 4)}px`);
    node.dataset.burstX = Math.cos(angle) * explosionRadius + random(-5, 5);
    node.dataset.burstY = Math.sin(angle) * explosionRadius * 0.52 + random(-5, 5);
    node.dataset.orbitX = Math.cos(angle + Math.PI * 1.4) * orbitRadius;
    node.dataset.orbitY = Math.sin(angle + Math.PI * 1.4) * orbitRadius * 0.46;
    node.dataset.endX = Math.cos(angle) * collapseRadius;
    node.dataset.endY = Math.sin(angle) * collapseRadius * 0.55;
    node.dataset.rotation = random(-260, 260);
    node.dataset.depth = random(-220, 190);
    node.dataset.delay = index * 0.002;
    fragment.appendChild(node);
  }

  layer.appendChild(fragment);
}

function getFragmentBirthVars() {
  return {
    opacity: 0,
    x: "0vw",
    y: "0vh",
    z: 0,
    scale: 0.08,
    rotation: 0,
  };
}

function getFragmentExplosionVars() {
  return {
    opacity: (index) => (index % 5 === 0 ? 0.24 : random(0.42, 0.84)),
    x: (index, element) => `${element.dataset.burstX}vw`,
    y: (index, element) => `${element.dataset.burstY}vh`,
    z: (index, element) => Number(element.dataset.depth),
    rotation: (index, element) => `${Number(element.dataset.rotation) * 0.55}deg`,
    scale: () => random(0.72, 1.45),
    duration: 0.82,
    stagger: { each: 0.0018, from: "center" },
    ease: "expo.out",
  };
}

function getFragmentOrbitVars() {
  return {
    opacity: (index) => (index % 4 === 0 ? 0.16 : random(0.3, 0.68)),
    x: (index, element) => `${element.dataset.orbitX}vw`,
    y: (index, element) => `${element.dataset.orbitY}vh`,
    z: 0,
    rotation: (index, element) => `${Number(element.dataset.rotation) + 220}deg`,
    scale: () => random(0.42, 1),
    duration: 0.82,
    stagger: { each: 0.003, from: "random" },
    ease: "spiral.inOut",
  };
}

function getFragmentCollapseVars() {
  return {
    opacity: (index) => (index % 6 === 0 ? 0.08 : 0.38),
    x: (index, element) => `${element.dataset.endX}vw`,
    y: (index, element) => `${element.dataset.endY}vh`,
    z: 0,
    rotation: 0,
    scale: 0.18,
    duration: 0.72,
    stagger: { each: 0.0024, from: "end" },
    ease: "gravity.out",
  };
}

function createSparks(count) {
  const layer = document.querySelector(".lightning-layer");
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < count; i += 1) {
    const spark = document.createElement("i");
    spark.className = "spark";
    fragment.appendChild(spark);
  }

  layer.appendChild(fragment);
}

function burstSparks(count, minX, maxX, duration) {
  const sparks = gsap.utils.shuffle(gsap.utils.toArray(".spark")).slice(0, count);

  sparks.forEach((spark) => {
    spark.style.setProperty("--x", `${random(minX, maxX)}vw`);
    spark.style.setProperty("--y", `${random(32, 68)}vh`);

    gsap.fromTo(
      spark,
      { opacity: random(0.58, 1), scale: random(0.8, 2.2), x: 0, y: 0 },
      {
        opacity: 0,
        scale: 0,
        x: random(-170, 170),
        y: random(-110, 110),
        duration: random(duration * 0.55, duration * 1.2),
        ease: "power3.out",
      },
    );
  });
}

function setupParticleField() {
  const canvas = document.querySelector("#particles");
  const ctx = canvas.getContext("2d");
  const dpr = clamp(window.devicePixelRatio || 1, 1, 2);

  function resize() {
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  window.addEventListener("resize", resize);

  state.particles = Array.from({ length: 140 }, () => ({
    x: random(0, window.innerWidth),
    y: random(0, window.innerHeight),
    vx: random(-0.1, 0.12),
    vy: random(-0.16, -0.025),
    size: random(0.4, 1.8),
    alpha: random(0.04, 0.25),
    red: Math.random() > 0.72,
  }));

  function render() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    state.particles.forEach((particle) => {
      particle.x += particle.vx;
      particle.y += particle.vy;

      if (particle.y < -12) particle.y = window.innerHeight + 12;
      if (particle.x < -12) particle.x = window.innerWidth + 12;
      if (particle.x > window.innerWidth + 12) particle.x = -12;

      ctx.beginPath();
      ctx.fillStyle = particle.red
        ? `rgba(255, 38, 61, ${particle.alpha})`
        : `rgba(190, 194, 204, ${particle.alpha})`;
      ctx.shadowBlur = particle.red ? 14 : 5;
      ctx.shadowColor = particle.red ? "rgba(255,38,61,.68)" : "rgba(190,194,204,.3)";
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });

    state.raf = requestAnimationFrame(render);
  }

  render();
}

function prepareText() {
  const title = document.querySelector(SELECTORS.title);
  title.innerHTML = title.textContent
    .split("")
    .map((char, index) => {
      const offset = index - title.textContent.length / 2;
      return `<span style="--offset:${offset}">${char === " " ? "&nbsp;" : char}</span>`;
    })
    .join("");

  gsap.set(`${SELECTORS.title} span`, {
    opacity: 0,
    x: (index, element) => Number(element.style.getPropertyValue("--offset")) * 7,
    y: 22,
    scale: 0.92,
    filter: "blur(14px)",
  });
}

function getPetalOrigin(index, total) {
  const angle = (index / total) * Math.PI * 2 + random(-0.8, 0.8);
  const radius = random(280, 780);

  return {
    x: Math.cos(angle) * radius + random(-260, 260),
    y: Math.sin(angle) * radius + random(-190, 190),
    z: random(-260, 220),
    scale: random(0.28, 1.18),
    rotation: random(-220, 220),
    blur: random(2, 11),
  };
}

function getSvgCenter(svg) {
  const viewBox = svg.viewBox.baseVal;
  return {
    x: viewBox.x + viewBox.width / 2,
    y: viewBox.y + viewBox.height / 2,
  };
}

function normalizeColor(color = "") {
  return color.trim().toLowerCase();
}
