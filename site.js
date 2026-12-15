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
  const desk = document.querySelector(".desk"), monitor = desk.querySelector(".monitor"), video = monitor.querySelector("video");
  const status = tryit.querySelector(".status"), file = tryit.querySelector("[type=file]");
  const walls = tryit.querySelectorAll("[data-wall]"), views = tryit.querySelectorAll("[data-show]");
  let chosen = null;

  const view = (name) => {
    desk.dataset.view = name;
    views.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.show === name)));
  };
  const closeYouTube = () => {
    monitor.querySelector("iframe")?.remove();
    desk.classList.remove("youtube");
  };
  const reveal = () => desk.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
  const wall = (button) => {
    closeYouTube();
    if (chosen) URL.revokeObjectURL(chosen);
    chosen = null;
    status.textContent = "";
    walls.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    video.poster = `media/${button.dataset.wall}.jpg`;
    video.src = `media/${button.dataset.wall}.mp4`;
    if (!paused) video.play().catch(() => {});
  };

  for (const button of walls) button.addEventListener("click", () => { wall(button); reveal(); });
  for (const button of views) button.addEventListener("click", () => { closeYouTube(); view(button.dataset.show); reveal(); });

  file.addEventListener("change", () => {
    const picked = file.files[0];
    file.value = "";
    if (!picked) return;
    closeYouTube();
    if (chosen) URL.revokeObjectURL(chosen);
    chosen = URL.createObjectURL(picked);
    status.textContent = "Playing your video. Press Lock screen to see it there too.";
    walls.forEach((b) => b.setAttribute("aria-pressed", "false"));
    video.removeAttribute("poster");
    video.src = chosen;
    if (!paused) video.play().catch(() => {});
    reveal();
  });
  video.addEventListener("error", () => {
    if (!chosen) return;
    wall(walls[0]);
    status.textContent = "Your browser can’t play this file. An MP4 or MOV usually works.";
  });

  // YouTube's own preview pictures load only when someone opens this part.
  tryit.querySelector(".more").addEventListener("toggle", () => {
    for (const img of tryit.querySelectorAll("[data-thumb]:not([src])")) img.src = `https://i.ytimg.com/vi/${img.dataset.thumb}/mqdefault.jpg`;
  });

  const play = (link) => {
    const found = youtube(link);
    if (!found) { status.textContent = "That doesn’t look like a YouTube video link. Copy it from the Share button and try again."; return; }
    closeYouTube();
    view("desktop");
    const frame = document.createElement("iframe");
    frame.title = "YouTube video preview";
    frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = `https://www.youtube-nocookie.com/embed/${found.id}?` +
      new URLSearchParams({ autoplay: 1, mute: 1, loop: 1, playlist: found.id, start: found.start, playsinline: 1, rel: 0 });
    monitor.append(frame);
    desk.classList.add("youtube");
    status.textContent = "If the video doesn’t start, its owner may not allow it on other sites. Pick a wallpaper to go back.";
    reveal();
  };
  tryit.addEventListener("submit", (event) => { event.preventDefault(); play(tryit.elements.link.value); });
  for (const button of tryit.querySelectorAll("[data-video]")) button.addEventListener("click", () => play(button.dataset.video));
}
