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
  for (const el of document.querySelectorAll(".now"))
    el.textContent = now.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" }) + "  " + now.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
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

// Lets a visitor put their own choice on the desk. Nothing loads from YouTube before they ask.
function youtube(link) {
  let url;
  try { url = new URL(link.trim()); } catch { return null; }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const path = url.pathname.split("/");
  let id = null;
  if (host === "youtu.be") id = path[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com")
    id = path[1] === "watch" ? url.searchParams.get("v") : ["shorts", "embed", "live"].includes(path[1]) ? path[2] : null;
  if (!/^[\w-]{11}$/.test(id ?? "")) return null;
  const time = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(url.searchParams.get("t") ?? url.searchParams.get("start") ?? "");
  const start = time ? (+time[1] || 0) * 3600 + (+time[2] || 0) * 60 + (+time[3] || 0) : 0;
  return { id, start };
}

const tryit = document.querySelector(".tryit");
if (tryit) {
  const screens = { desktop: document.querySelector(".monitor"), lock: document.querySelector(".lid") };
  const videos = Object.values(screens).map((s) => s.querySelector(":scope > video"));
  const status = tryit.querySelector(".status"), file = tryit.querySelector("[type=file]");
  const picks = tryit.querySelectorAll("[data-wall], [data-video]"), targets = tryit.querySelectorAll("[data-target]");
  let chosen = null, target = "desktop", current = null;

  // YouTube's own pictures for its samples, loaded once the section is near the screen.
  new IntersectionObserver((entries, me) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    for (const img of tryit.querySelectorAll("[data-thumb]")) img.src = `https://i.ytimg.com/vi/${img.dataset.thumb}/mqdefault.jpg`;
    me.disconnect();
  }, { rootMargin: "300px" }).observe(tryit);

  const mark = (button) => picks.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
  const reset = () => {
    for (const screen of Object.values(screens)) {
      screen.querySelector("iframe")?.remove();
      screen.querySelector(".still").hidden = true;
      screen.querySelector(":scope > video").hidden = false;
    }
    if (chosen) URL.revokeObjectURL(chosen);
    chosen = null;
    current = null;
    status.textContent = "";
  };
  const show = (src, poster) => {
    for (const v of videos) {
      poster ? (v.poster = poster) : v.removeAttribute("poster");
      v.src = src;
      if (!paused && v.dataset.seen) v.play().catch(() => {});
    }
  };
  const reveal = () => document.querySelector(".pair").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });

  const wall = (button) => {
    reset();
    mark(button);
    show(`media/${button.dataset.wall}.mp4`, `media/${button.dataset.wall}.jpg`);
  };
  tryit.querySelectorAll("[data-wall]").forEach((b) => b.addEventListener("click", () => { wall(b); reveal(); }));

  file.addEventListener("change", () => {
    const picked = file.files[0];
    file.value = "";
    if (!picked) return;
    reset();
    mark(null);
    chosen = URL.createObjectURL(picked);
    show(chosen);
    status.textContent = "Playing your video on the desktop and the lock screen.";
    reveal();
  });
  videos[0].addEventListener("error", () => {
    if (!chosen) return;
    wall(tryit.querySelector("[data-wall]"));
    status.textContent = "Your browser can’t play this file. An MP4 or MOV usually works.";
  });

  const picture = (img, id) => {
    img.classList.remove("boxed");
    // The smaller picture YouTube falls back to carries black bars, so zoom past them.
    img.onerror = () => { img.onerror = null; img.classList.add("boxed"); img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; };
    img.src = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
    img.hidden = false;
  };
  // One YouTube player at a time: it plays on the chosen screen, the other shows its picture.
  const play = (link, button) => {
    const found = youtube(link);
    if (!found) { status.textContent = "That doesn’t look like a YouTube video link. Copy it from the Share button and try again."; return; }
    reset();
    mark(button);
    current = { link, button };
    for (const [name, screen] of Object.entries(screens)) {
      const video = screen.querySelector(":scope > video");
      video.pause();
      video.hidden = true;
      if (name !== target) { picture(screen.querySelector(".still"), found.id); continue; }
      const frame = document.createElement("iframe");
      frame.title = "YouTube video preview";
      frame.tabIndex = -1;
      frame.allow = "autoplay; encrypted-media";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = `https://www.youtube-nocookie.com/embed/${found.id}?` +
        new URLSearchParams({ autoplay: 1, mute: 1, loop: 1, playlist: found.id, start: found.start, controls: 0, playsinline: 1, rel: 0, iv_load_policy: 3, disablekb: 1 });
      screen.querySelector(".mac, .lock").before(frame);
    }
    status.textContent = "If the video doesn’t start, its owner may not allow it on other sites. Try another one.";
    reveal();
  };
  tryit.addEventListener("submit", (event) => { event.preventDefault(); play(tryit.elements.link.value, null); });
  tryit.querySelectorAll("[data-video]").forEach((b) => b.addEventListener("click", () => play(b.dataset.video, b)));

  for (const button of targets) button.addEventListener("click", () => {
    target = button.dataset.target;
    targets.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    if (current) play(current.link, current.button);
  });
}
