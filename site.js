const site = window.SITE;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

for (const [name, url] of [["download", site.downloadURL], ["checkout", site.checkoutURL]]) {
  for (const link of document.querySelectorAll(`[data-link="${name}"]`)) {
    if (url) { link.href = url; continue; }
    link.removeAttribute("href");
    link.setAttribute("aria-disabled", "true");
    link.textContent = "Coming soon";
  }
}
for (const link of document.querySelectorAll("[data-support]")) {
  link.href = `mailto:${site.supportEmail}`;
  link.textContent = site.supportEmail;
}

// Flip clocks show the visitor's own time.
function card(kind) {
  const el = document.createElement("div");
  el.className = `card ${kind}`;
  el.innerHTML = '<div class="half top"><span></span></div><div class="half bottom"><span></span></div>';
  return el;
}
function show(el, value) {
  const [top, bottom] = el.querySelectorAll(":scope > .half:not(.flap) > span");
  const old = top.textContent;
  if (old === value) return;
  top.textContent = bottom.textContent = value;
  if (!old || calm) return;
  const flap = top.parentElement.cloneNode(true);
  flap.classList.add("flap");
  flap.firstElementChild.textContent = old;
  flap.addEventListener("animationend", () => flap.remove());
  el.append(flap);
}
const clocks = [...document.querySelectorAll(".clock")].map((el) => {
  const parts = { hours: card("hours"), minutes: card("minutes"), period: document.createElement("div") };
  parts.period.className = "period";
  el.append(parts.hours, parts.minutes, parts.period);
  return parts;
});
function tick() {
  const now = new Date();
  const hour = String(now.getHours() % 12 || 12), minute = String(now.getMinutes()).padStart(2, "0");
  for (const c of clocks) {
    show(c.hours, hour);
    show(c.minutes, minute);
    c.period.textContent = now.getHours() < 12 ? "AM" : "PM";
  }
  for (const el of document.querySelectorAll(".lock time")) el.textContent = `${hour}:${minute}`;
  for (const el of document.querySelectorAll(".lock .date"))
    el.textContent = now.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" });
}
tick();
setInterval(tick, 1000);

// Videos play only while they are on screen.
let paused = calm;
const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    target.dataset.seen = isIntersecting ? "1" : "";
    isIntersecting && !paused ? target.play().catch(() => {}) : target.pause();
  }
});
const videos = document.querySelectorAll("video");
videos.forEach((v) => watcher.observe(v));

const hero = document.querySelector(".hero video"), pause = document.querySelector(".pause");
if (hero) {
  const label = () => { pause.textContent = paused ? "Play" : "Pause"; };
  label();
  pause.addEventListener("click", () => {
    paused = !paused;
    label();
    videos.forEach((v) => (!paused && v.dataset.seen ? v.play().catch(() => {}) : v.pause()));
  });
  const choices = document.querySelectorAll("[data-scene]");
  for (const button of choices) button.addEventListener("click", () => {
    choices.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    hero.poster = `media/${button.dataset.scene}.jpg`;
    hero.src = `media/${button.dataset.scene}.mp4`;
    if (!paused) hero.play().catch(() => {});
  });
}

const paint = document.querySelector(".paint");
if (paint) {
  const target = document.querySelector(".stage .clock");
  const colors = { hours: "#ffffff", minutes: "#ffb624", period: "#ffffff" };
  const apply = () => Object.entries(colors).forEach(([k, v]) => target.style.setProperty(`--${k}`, v));
  apply();
  paint.addEventListener("change", ({ target: input }) => {
    const part = paint.elements.part.value;
    if (input.name === "color") {
      for (const key of part === "all" ? Object.keys(colors) : [part]) colors[key] = input.value;
      apply();
    } else {
      const current = part === "all" ? null : colors[part];
      for (const option of paint.elements.color) option.checked = option.value === current;
    }
  });
}
