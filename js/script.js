import { blobCss, cssText, fromHash, paint, splitAlpha, toHash, withAlpha } from "./gradient.js";
import { copy, fullScreen, siteUrl } from "./site.js";

const colors = [
  "#87ceeb",
  "#fffacd",
  "#fff0f5",
  "#f5fffa",
  "#ff7f50",
  "#40e0d0",
  "#9dc183",
  "#d896ff",
  "#f5f5dc",
  "#708090",
  "#ea7e5d",
  "#1560bd",
  "#708238",
  "#ffdb58",
  "#008080",
  "#cb4154",
  "#36454f",
  "#ffe5b4",
  "#4b0082",
  "#228b22",
];

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const handles = $("handles");
const controls = {
  color: $("color"),
  opacity: $("opacity"),
  size: $("size"),
  background: $("background"),
  hasBackground: $("has-background"),
};

// The painting, and which blob (if any) is being changed. New blobs go on top,
// which in CSS is first.
let painting = { type: "blobs", blobs: [] };
let selected = null;
const brush = { color: colors[0], alpha: 1, size: 80, shape: "circle" };
let preview = null;

// ── History ────────────────────────────────────────────────────────────────

const undoStack = [];
const redoStack = [];

/** Call after every change worth undoing */
function commit() {
  const step = JSON.stringify(painting);
  if (step !== undoStack.at(-1)) {
    undoStack.push(step);
    redoStack.length = 0;
  }
  saved();
}

// The page's link always holds the painting, so it can be shared or reloaded
function saved() {
  render();
  history.replaceState(null, "", painting.blobs.length ? `#${toHash(painting)}` : location.pathname);
}

function travel(from, to) {
  to.push(from.pop());
  painting = JSON.parse(undoStack.at(-1));
  selected = null;
  saved();
}

// The first step is the blank (or linked) start, which can't be undone
$("undo").addEventListener("click", () => undoStack.length > 1 && travel(undoStack, redoStack));
$("redo").addEventListener("click", () => redoStack.length > 0 && travel(redoStack, undoStack));

$("clear").addEventListener("click", () => {
  painting = { type: "blobs", blobs: [] };
  selected = null;
  commit();
});

// ── Drawing it ─────────────────────────────────────────────────────────────

function render() {
  const shown = preview ? { ...painting, blobs: [preview, ...painting.blobs] } : painting;
  paint(canvas, shown);
  document.documentElement.style.setProperty("--current-background", painting.background || "transparent");
  document.documentElement.style.setProperty(
    "--current-gradient",
    painting.blobs.length ? painting.blobs.map(blobCss).join(", ") : "var(--site-gradient)"
  );

  $("empty").hidden = painting.blobs.length > 0 || Boolean(preview);
  $("css").textContent = painting.blobs.length || painting.background ? cssText(painting) : "/* paint something! */";
  $("undo").disabled = undoStack.length < 2;
  $("redo").disabled = redoStack.length === 0;
  $("copy").disabled = !painting.blobs.length && !painting.background;

  const remixing = painting.name && painting.blobs.length;
  $("remixing").hidden = !remixing;
  if (remixing) {
    $("remixing-link").textContent = painting.name;
    $("remixing-link").href = siteUrl(`/fancy-gradients/#${encodeURIComponent(painting.name)}`);
  }

  renderHandles();
  renderTools();
}

// A dot on each blob to grab, move and change it
function renderHandles() {
  handles.replaceChildren(
    ...painting.blobs.map((blob, index) => {
      const handle = document.createElement("button");
      handle.type = "button";
      handle.className = "handle";
      handle.style.left = `${blob.x}%`;
      handle.style.top = `${blob.y}%`;
      handle.style.setProperty("--handle-color", splitAlpha(blob.color).hex);
      handle.setAttribute("aria-label", `blob ${index + 1}, ${splitAlpha(blob.color).hex}, at ${blob.x}% ${blob.y}%`);
      handle.setAttribute("aria-pressed", selected === index);
      handle.dataset.index = index;
      return handle;
    })
  );
}

// The tools show the chosen blob, or the brush when none is chosen
function renderTools() {
  const source = selected === null ? brushAsBlob() : painting.blobs[selected];
  const { hex, alpha } = splitAlpha(source.color);
  controls.color.value = hex;
  controls.opacity.value = Math.round((1 - alpha) * 100);
  $("opacity-value").textContent = `${controls.opacity.value}%`;
  controls.size.value = source.size;
  $("size-value").textContent = `${Math.round(source.size)}%`;
  document.querySelector(`input[name=shape][value=${source.shape || "circle"}]`).checked = true;
  for (const swatch of document.querySelectorAll(".swatch")) {
    swatch.setAttribute("aria-pressed", swatch.dataset.color === hex);
  }

  $("tools-title").textContent = selected === null ? "brush" : `blob ${selected + 1}`;
  $("selected-actions").hidden = selected === null;
  $("forward").disabled = selected === 0;
  $("backward").disabled = selected === painting.blobs.length - 1;

  controls.hasBackground.checked = Boolean(painting.background);
  $("background-field").hidden = !painting.background;
  if (painting.background) {
    controls.background.value = painting.background;
    $("background-value").textContent = painting.background;
  }
}

function brushAsBlob() {
  return { color: withAlpha(brush.color, brush.alpha), size: brush.size, shape: brush.shape };
}

// ── Painting ───────────────────────────────────────────────────────────────

function pointAt(event) {
  const rect = canvas.getBoundingClientRect();
  const clamp = (n) => Math.min(100, Math.max(0, Math.round(n)));
  return {
    x: clamp(((event.clientX - rect.left) / rect.width) * 100),
    y: clamp(((event.clientY - rect.top) / rect.height) * 100),
  };
}

let dragging = null;

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || document.fullscreenElement) return;
  const handle = event.target.closest(".handle");
  if (handle) {
    selected = Number(handle.dataset.index);
  } else {
    // A new blob, which follows the pointer until it's let go
    painting.blobs.unshift({ ...pointAt(event), ...brushAsBlob() });
    if (painting.blobs[0].shape === "circle") delete painting.blobs[0].shape;
    selected = 0;
  }
  preview = null;
  dragging = { pointer: event.pointerId, moved: !handle, painting: !handle };
  canvas.setPointerCapture(event.pointerId);
  render();
  event.preventDefault();
});

canvas.addEventListener("pointermove", (event) => {
  // Full screen is for looking at it, not painting
  if (document.fullscreenElement) return;
  if (dragging?.pointer === event.pointerId) {
    Object.assign(painting.blobs[selected], pointAt(event));
    dragging.moved = true;
    render();
  } else if (!dragging && event.pointerType === "mouse" && !event.target.closest(".handle")) {
    // Show where the next blob would go
    preview = { ...pointAt(event), ...brushAsBlob() };
    render();
  }
});

function stopDragging(event) {
  if (dragging?.pointer !== event.pointerId) return;
  const { moved, painting: wasNew } = dragging;
  dragging = null;
  // A new blob is only chosen while it's placed, so the brush is free for the
  // next one; click its dot to change it
  if (wasNew) selected = null;
  if (moved) commit();
  else render();
}

canvas.addEventListener("pointerup", stopDragging);
canvas.addEventListener("pointercancel", stopDragging);
canvas.addEventListener("pointerleave", () => {
  if (preview) {
    preview = null;
    render();
  }
});

// Arrow keys move the chosen dot; delete removes it
handles.addEventListener("focusin", (event) => {
  const handle = event.target.closest(".handle");
  if (handle && selected !== Number(handle.dataset.index)) {
    selected = Number(handle.dataset.index);
    render();
    handles.querySelector(`[data-index="${selected}"]`).focus();
  }
});

handles.addEventListener("keydown", (event) => {
  if (selected === null) return;
  const step = event.shiftKey ? 5 : 1;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (moves[event.key]) {
    const blob = painting.blobs[selected];
    blob.x = Math.min(100, Math.max(0, blob.x + moves[event.key][0]));
    blob.y = Math.min(100, Math.max(0, blob.y + moves[event.key][1]));
  } else if (event.key === "Delete" || event.key === "Backspace") {
    removeSelected();
    return;
  } else {
    return;
  }
  event.preventDefault();
  commit();
  handles.querySelector(`[data-index="${selected}"]`).focus();
});

$("show-dots").addEventListener("change", (event) => {
  handles.hidden = !event.target.checked;
});

// ── The tools ──────────────────────────────────────────────────────────────

for (const color of colors) {
  const swatch = document.createElement("button");
  swatch.type = "button";
  swatch.className = "swatch";
  swatch.style.backgroundColor = color;
  swatch.dataset.color = color;
  swatch.setAttribute("aria-label", color);
  swatch.addEventListener("click", () => setColor(color));
  $("palette").append(swatch);
}

function setColor(hex) {
  brush.color = hex;
  change((blob) => (blob.color = withAlpha(hex, splitAlpha(blob.color).alpha)));
}

/** Changes the chosen blob (if any), and remembers it for the next one */
function change(update, { final = true } = {}) {
  if (selected !== null) {
    update(painting.blobs[selected]);
    if (final) commit();
    else render();
  } else {
    renderTools();
  }
}

controls.color.addEventListener("input", () => {
  brush.color = controls.color.value;
  change((blob) => (blob.color = withAlpha(controls.color.value, splitAlpha(blob.color).alpha)), { final: false });
});

controls.opacity.addEventListener("input", () => {
  brush.alpha = 1 - controls.opacity.value / 100;
  $("opacity-value").textContent = `${controls.opacity.value}%`;
  change((blob) => (blob.color = withAlpha(splitAlpha(blob.color).hex, brush.alpha)), { final: false });
});

controls.size.addEventListener("input", () => {
  brush.size = Number(controls.size.value);
  $("size-value").textContent = `${brush.size}%`;
  change((blob) => (blob.size = brush.size), { final: false });
});

// Sliders and the colour picker change things as they move; this makes each
// whole movement one step to undo
for (const input of [controls.color, controls.opacity, controls.size]) {
  input.addEventListener("change", () => selected !== null && commit());
}

for (const radio of document.querySelectorAll("input[name=shape]")) {
  radio.addEventListener("change", () => {
    brush.shape = radio.value;
    change((blob) => {
      if (radio.value === "ellipse") blob.shape = "ellipse";
      else delete blob.shape;
    });
  });
}

controls.hasBackground.addEventListener("change", () => {
  painting.background = controls.hasBackground.checked ? controls.background.value : undefined;
  commit();
});

controls.background.addEventListener("input", () => {
  painting.background = controls.background.value;
  render();
});
controls.background.addEventListener("change", commit);

// ── The chosen blob ────────────────────────────────────────────────────────

function deselect() {
  selected = null;
  render();
}

function removeSelected() {
  painting.blobs.splice(selected, 1);
  selected = null;
  commit();
}

function move(by) {
  const to = selected + by;
  if (to < 0 || to >= painting.blobs.length) return;
  const [blob] = painting.blobs.splice(selected, 1);
  painting.blobs.splice(to, 0, blob);
  selected = to;
  commit();
}

$("done").addEventListener("click", deselect);
$("delete").addEventListener("click", removeSelected);
$("forward").addEventListener("click", () => move(-1));
$("backward").addEventListener("click", () => move(1));

document.addEventListener("keydown", (event) => {
  const mod = event.metaKey || event.ctrlKey;
  if (mod && event.key.toLowerCase() === "z") {
    event.preventDefault();
    $(event.shiftKey ? "redo" : "undo").click();
  } else if (event.key === "Escape" && selected !== null) {
    deselect();
  }
});

// ── Surprise! ──────────────────────────────────────────────────────────────

$("surprise").addEventListener("click", () => {
  const random = (min, max) => Math.round(min + Math.random() * (max - min));
  const pick = () => colors[random(0, colors.length - 1)];
  const count = random(3, 7);
  painting = {
    type: "blobs",
    background: Math.random() < 0.4 ? pick() : undefined,
    blobs: Array.from({ length: count }, () => ({
      x: random(0, 100),
      y: random(0, 100),
      color: pick(),
      size: random(40, 100),
    })),
  };
  selected = null;
  commit();
});

// ── Sharing ────────────────────────────────────────────────────────────────

$("copy").addEventListener("click", () => copy(cssText(painting), "copied!", $("copy")));

fullScreen(canvas, $("full-screen"));

// ── Start ──────────────────────────────────────────────────────────────────

const fromLink = fromHash(location.hash);
if (fromLink?.type === "blobs") painting = fromLink;
commit();
