const SVG_URL = "Frame.svg";
const RED = "#B01626";
const HOT_RED = "#ff263d";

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

  gsap.registerEffect({
    name: "shake",
    effect: (targets, config) => {
      const keyframes = Array.from({ length: config.repeat }, (_, index) => {
        const falloff = 1 - index / config.repeat;
        return {
          x: random(-config.x, config.x) * falloff,
          y: random(-config.y, config.y) * falloff,
          rotation: random(-config.rotation, config.rotation) * falloff,
          duration: config.duration,
        };
      });

      keyframes.push({ x: 0, y: 0, rotation: 0, duration: config.duration * 1.8 });

      return gsap.to(targets, {
        keyframes,
        ease: "none",
        clearProps: "x,y,rotation",
      });
    },
    defaults: { x: 7, y: 4, rotation: 0.18, duration: 0.035, repeat: 7 },
  });

  prepareText();
  setupParticleField();

  const logo = await loadLogo();
  const pieces = prepareLogoPaths(logo.svg);
  createSparks(90);
  buildTimeline(logo, pieces);
}

// Load the original SVG file and animate its real paths in-place.
async function loadLogo() {
  const mount = document.querySelector("#logoMount");
  const response = await fetch(SVG_URL);
  const markup = await response.text();

  mount.innerHTML = markup;
  const svg = mount.querySelector("svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "TNX Clan logo");
  svg.querySelectorAll("path").forEach((path, index) => {
    path.dataset.index = index;
    path.classList.add("logo-path");
  });

  return { mount, svg };
}

// Split the SVG into animation groups without redrawing or replacing the logo.
function prepareLogoPaths(svg) {
  const all = gsap.utils.toArray(svg.querySelectorAll("path"));
  const redPaths = all.filter((path) => normalizeColor(path.getAttribute("fill")) === RED.toLowerCase());
  const darkPaths = all.filter((path) => normalizeColor(path.getAttribute("fill")) !== RED.toLowerCase());
  const bounds = all.map((path) => ({ path, box: path.getBBox() }));

  const centerX = getSvgCenter(svg).x;
  const isEnergySlash = (path) => {
    const box = path.getBBox();
    return box.x > centerX - 20 && box.y > 300 && box.width > 430 && box.height > 250;
  };
  const rosePaths = redPaths.filter((path) => !isEnergySlash(path));
  const energyXPaths = redPaths.filter((path) => !rosePaths.includes(path));
  const leftLetters = darkPaths.filter((path) => path.getBBox().x < centerX + 60);
  const rightLetters = darkPaths.filter((path) => path.getBBox().x >= centerX + 60);

  all.forEach((path) => {
    const fill = path.getAttribute("fill") || RED;
    const length = path.getTotalLength();
    path.dataset.fill = fill;
    path.dataset.length = length;
    path.classList.add("draw-path");
    gsap.set(path, {
      fill: "transparent",
      stroke: normalizeColor(fill) === "black" ? "rgba(255,255,255,0.82)" : HOT_RED,
      strokeWidth: normalizeColor(fill) === "black" ? 2.5 : 3.2,
      strokeDasharray: length,
      strokeDashoffset: length,
      opacity: 0,
    });
  });

  const petalClones = rosePaths.map((path, index) => {
    const clone = path.cloneNode(true);
    clone.removeAttribute("data-index");
    clone.classList.add("petal-clone");
    path.parentNode.insertBefore(clone, path);
    const from = petalOrigin(index, rosePaths.length);

    gsap.set(clone, {
      fill: RED,
      stroke: "rgba(255, 38, 61, 0.48)",
      strokeWidth: 1.6,
      opacity: 0,
      x: from.x,
      y: from.y,
      z: from.z,
      scale: from.scale,
      rotation: from.rotation,
      filter: `blur(${from.blur}px)`,
      transformOrigin: "50% 50%",
    });

    return clone;
  });

  return {
    all,
    bounds,
    redPaths,
    darkPaths,
    rosePaths,
    energyXPaths,
    leftLetters,
    rightLetters,
    petalClones,
  };
}

// Main cinematic sequence: lightning, petal assembly, path forging, reveal, final hold.
function buildTimeline(logo, pieces) {
  const camera = "#camera";
  const sweepBolt = "#sweepBolt";
  const xBolts = ".x-bolt";
  const sweepLength = document.querySelector(sweepBolt).getTotalLength();

  gsap.set(".intro", { autoAlpha: 1 });
  gsap.set(".lightning-sweep", { opacity: 1 });
  gsap.set(sweepBolt, { strokeDasharray: sweepLength, strokeDashoffset: sweepLength });
  gsap.set(xBolts, {
    strokeDasharray: (_, path) => path.getTotalLength(),
    strokeDashoffset: (_, path) => path.getTotalLength(),
  });

  const tl = gsap.timeline({ defaults: { ease: "power4.out" } });

  tl.fromTo(".intro", { backgroundColor: "#000" }, { backgroundColor: "#030305", duration: 0.5 }, 0)
    .to(logo.mount, { opacity: 1, duration: 0.1 }, 0.8)
    .to(
      sweepBolt,
      {
        strokeDashoffset: -sweepLength,
        duration: 0.58,
        ease: "expo.out",
      },
      0.5,
    )
    .fromTo(".bloom-sweep", { xPercent: -80, opacity: 0, scale: 0.35 }, { xPercent: 68, opacity: 0.85, scale: 1.15, duration: 0.55, ease: "expo.out" }, 0.5)
    .to(".bloom-sweep", { opacity: 0, scale: 1.55, duration: 0.5 }, 0.86)
    .add(() => burstSparks(34, 12, 58, 0.45), 0.52)
    .add(() => gsap.effects.shake(camera, { x: 6, y: 3, repeat: 5 }), 0.58)
    .to(logo.mount, { scale: 0.965, duration: 1.6, ease: "expo.out" }, 1.05)
    .to(
      pieces.petalClones,
      {
        opacity: 1,
        x: 0,
        y: 0,
        z: 0,
        scale: 1,
        rotation: 0,
        filter: "blur(0px)",
        duration: 1.35,
        stagger: { each: 0.045, from: "random" },
        ease: "expo.out",
      },
      1.02,
    )
    .to(pieces.petalClones, { opacity: 0.08, duration: 0.32, ease: "power2.out" }, 2.18)
    .to(
      pieces.rosePaths,
      {
        opacity: 1,
        strokeDashoffset: 0,
        duration: 1.1,
        stagger: { each: 0.035, from: "center" },
        ease: "power4.out",
      },
      2.22,
    )
    .to(pieces.rosePaths, { fill: RED, strokeWidth: 1.1, duration: 0.55, stagger: 0.018, ease: "power2.out" }, 3.04)
    .to(logo.mount, { filter: "drop-shadow(0 0 20px rgba(255,38,61,.6)) drop-shadow(0 0 62px rgba(176,22,38,.52))", duration: 0.7 }, 3.1)
    .add(() => burstSparks(28, 40, 60, 0.5), 3.38)
    .fromTo(".shockwave", { opacity: 0.84, scale: 0.16 }, { opacity: 0, scale: 2.2, duration: 0.78, ease: "expo.out" }, 3.45)
    .fromTo(".bloom-center", { opacity: 0.75, scale: 0.3 }, { opacity: 0, scale: 1.45, duration: 0.88, ease: "expo.out" }, 3.46)
    .to(
      pieces.leftLetters,
      {
        opacity: 1,
        strokeDashoffset: 0,
        fill: "transparent",
        stroke: "rgba(245,240,234,0.72)",
        strokeWidth: 1.2,
        filter: "blur(0px)",
        duration: 1,
        stagger: 0.07,
        ease: "expo.out",
      },
      3.85,
    )
    .to(pieces.leftLetters, { fill: (index, path) => path.dataset.fill, duration: 0.45, ease: "power2.out" }, 4.78)
    .fromTo(logo.mount, { scale: 0.94 }, { scale: 1, duration: 1.15, ease: "expo.out" }, 3.9)
    .to(".lightning-x", { opacity: 1, duration: 0.05 }, 5.0)
    .to(
      xBolts,
      {
        strokeDashoffset: 0,
        duration: 0.32,
        stagger: 0.04,
        ease: "expo.out",
      },
      5.02,
    )
    .add(() => gsap.effects.shake(camera, { x: 12, y: 7, rotation: 0.28, repeat: 9 }), 5.04)
    .fromTo(".bloom-center", { opacity: 0.95, scale: 0.45 }, { opacity: 0, scale: 1.8, duration: 0.74, ease: "expo.out" }, 5.08)
    .to(
      [...pieces.energyXPaths, ...pieces.rightLetters],
      {
        opacity: 1,
        strokeDashoffset: 0,
        fill: "transparent",
        stroke: (index, path) => (normalizeColor(path.dataset.fill) === "black" ? "rgba(245,240,234,0.65)" : HOT_RED),
        strokeWidth: 1,
        duration: 0.74,
        stagger: { each: 0.045, from: "center" },
        ease: "expo.out",
      },
      5.12,
    )
    .to(".lightning-x", { opacity: 0, duration: 0.7, ease: "power2.out" }, 5.35)
    .to(
      pieces.all,
      {
        fill: (index, path) => path.dataset.fill,
        stroke: (index, path) => (normalizeColor(path.dataset.fill) === "black" ? "rgba(176,22,38,0.58)" : HOT_RED),
        strokeWidth: (index, path) => (normalizeColor(path.dataset.fill) === "black" ? 0.65 : 0),
        duration: 0.42,
        ease: "power2.out",
      },
      5.55,
    )
    .to(logo.mount, { filter: "drop-shadow(0 0 15px rgba(255,38,61,.52)) drop-shadow(0 0 46px rgba(176,22,38,.45))", duration: 0.8 }, 5.65)
    .to("#clanTitle", { opacity: 1, duration: 0.05 }, 5.78)
    .to(
      "#clanTitle span",
      {
        opacity: 1,
        y: 0,
        scale: 1,
        filter: "blur(0px)",
        duration: 0.62,
        stagger: 0.045,
        ease: "expo.out",
      },
      5.82,
    )
    .to("#tagline", { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.78, ease: "power4.out" }, 6.45)
    .to(logo.mount, { scale: 1.012, duration: 1.2, yoyo: true, repeat: -1, ease: "sine.inOut" }, 6.95)
    .to(".bloom-center", { opacity: 0.16, scale: 0.86, duration: 1.4, yoyo: true, repeat: -1, ease: "sine.inOut" }, 6.95);
}

function normalizeColor(color = "") {
  return color.trim().toLowerCase();
}

function getSvgCenter(svg) {
  const viewBox = svg.viewBox.baseVal;
  return {
    x: viewBox.x + viewBox.width / 2,
    y: viewBox.y + viewBox.height / 2,
  };
}

function petalOrigin(index, total) {
  const angle = (index / total) * Math.PI * 2 + random(-0.8, 0.8);
  const radius = random(260, 760);
  return {
    x: Math.cos(angle) * radius + random(-240, 240),
    y: Math.sin(angle) * radius + random(-180, 180),
    z: random(-240, 220),
    scale: random(0.32, 1.22),
    rotation: random(-190, 190),
    blur: random(2, 10),
  };
}

function prepareText() {
  const title = document.querySelector("#clanTitle");
  title.innerHTML = title.textContent
    .split("")
    .map((char) => `<span>${char === " " ? "&nbsp;" : char}</span>`)
    .join("");
}

// Lightweight DOM sparks for lightning and impact bursts.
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
    const x = random(minX, maxX);
    const y = random(35, 66);
    spark.style.setProperty("--x", `${x}vw`);
    spark.style.setProperty("--y", `${y}vh`);

    gsap.fromTo(
      spark,
      { opacity: random(0.55, 1), scale: random(0.8, 1.8), x: 0, y: 0 },
      {
        opacity: 0,
        scale: 0,
        x: random(-130, 130),
        y: random(-90, 90),
        duration: random(duration * 0.55, duration * 1.2),
        ease: "power3.out",
      },
    );
  });
}

// Canvas particles stay subtle so the SVG and lightning remain the hero.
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

  state.particles = Array.from({ length: 110 }, () => ({
    x: random(0, window.innerWidth),
    y: random(0, window.innerHeight),
    vx: random(-0.09, 0.13),
    vy: random(-0.18, -0.03),
    size: random(0.45, 1.9),
    alpha: random(0.05, 0.28),
    red: Math.random() > 0.68,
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
      ctx.shadowBlur = particle.red ? 12 : 5;
      ctx.shadowColor = particle.red ? "rgba(255,38,61,.7)" : "rgba(190,194,204,.35)";
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });

    state.raf = requestAnimationFrame(render);
  }

  render();
}
