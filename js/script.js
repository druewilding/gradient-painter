import { surprise, todaysColors } from "./generate.js";
import { cssText, fromHash, layers, paint, placeStops, splitAlpha, toHash, withAlpha } from "./gradient.js";
import { copy, fullScreen, siteUrl } from "./site.js";

// The palette: a column for each hue round the colour wheel, from pale at the
// top to deep at the bottom, then greys. Worked out in OKLCH with daily-color,
// so each row is equally light and strong all the way along.
const colors = [
  "#ffdfdc",
  "#ffe1d1",
  "#fae5c3",
  "#eceac4",
  "#ddefcc",
  "#d1f2d7",
  "#c5f3e9",
  "#c3f1fd",
  "#d7eaff",
  "#e1e7ff",
  "#eee1ff",
  "#ffddef",
  "#ffb5ae",
  "#ffb891",
  "#f0c374",
  "#d5cf77",
  "#b3d98c",
  "#95dfa4",
  "#6fe2cd",
  "#6addf7",
  "#a2cfff",
  "#bbc7ff",
  "#d9baff",
  "#feaddb",
  "#ff7871",
  "#fa8233",
  "#d99b00",
  "#b7ac00",
  "#83bc38",
  "#43c46b",
  "#00c2ab",
  "#00bbda",
  "#59adff",
  "#8f9fff",
  "#c189fc",
  "#f077c0",
  "#db4241",
  "#c85d00",
  "#a77600",
  "#8c8300",
  "#5f9200",
  "#009a46",
  "#009583",
  "#0090a8",
  "#0083e0",
  "#636fef",
  "#9b5ad9",
  "#ca449a",
  "#972527",
  "#873d00",
  "#704e00",
  "#5e5800",
  "#3e6200",
  "#00672c",
  "#006457",
  "#006071",
  "#005798",
  "#4048a6",
  "#693996",
  "#8b2868",
  "#581b1a",
  "#542300",
  "#442e00",
  "#383400",
  "#243b00",
  "#003f18",
  "#003c34",
  "#003a45",
  "#01345e",
  "#272d60",
  "#3e2457",
  "#511c3d",
  "#ffffff",
  "#e4e4e4",
  "#cacaca",
  "#b1b1b1",
  "#989898",
  "#808080",
  "#696969",
  "#525252",
  "#3d3d3d",
  "#292929",
  "#161616",
  "#000000",
];

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const handles = $("handles");
const stopsBar = $("stops");
const controls = {
  color: $("color"),
  opacity: $("opacity"),
  size: $("size"),
  angle: $("angle"),
  background: $("background"),
  hasBackground: $("has-background"),
};

// The painting, and which blob or colour stop (if any) is being changed. New
// blobs go on top, which in CSS is first.
let painting = { type: "blobs", blobs: [] };
let selected = null;
const brush = { color: todaysColors()[0], alpha: 1, size: 80, shape: "circle" };
let preview = null;

/** Linear, radial and conic gradients are made of colour stops, not blobs */
const hasStops = () => painting.type !== "blobs";

/** What the dots stand for: the blobs, or the colour stops */
const items = () => (hasStops() ? painting.stops : painting.blobs);

const isBlank = () => painting.type === "blobs" && painting.blobs.length === 0;

const clamp = (n) => Math.min(100, Math.max(0, Math.round(n)));

// ── Kinds ──────────────────────────────────────────────────────────────────

/** A painting of a kind, from some colours (or the brush and today's) */
function fresh(kind, colors = []) {
  if (kind === "blobs") {
    return {
      type: "blobs",
      blobs: colors.slice(0, 6).map((color, i, list) => {
        const along = list.length > 1 ? i / (list.length - 1) : 0.5;
        return { x: clamp(15 + along * 70), y: clamp(20 + Math.sin(along * Math.PI) * 50), color, size: 70 };
      }),
    };
  }
  const start = colors.length >= 2 ? colors : [brush.color, ...todaysColors().slice(1, 3)];
  const gradient = { type: kind, stops: placeStops(start.slice(0, 6).map((color) => ({ color }))) };
  if (kind !== "radial") gradient.angle = 90;
  if (kind !== "linear") Object.assign(gradient, { x: 50, y: 50 });
  if (kind === "conic") gradient.stops.push({ color: gradient.stops[0].color, at: 100 });
  return placed(gradient);
}

/** Fills in what a gradient from a link or a surprise may have left out */
function placed(gradient) {
  if (gradient.type === "blobs") return gradient;
  const full = { ...gradient, stops: placeStops(gradient.stops) };
  if (full.type !== "radial" && !Number.isFinite(full.angle)) full.angle = 0;
  if (full.type !== "linear" && !Number.isFinite(full.x)) Object.assign(full, { x: 50, y: 50 });
  return full;
}

function switchKind(kind) {
  if (kind === painting.type) return;
  if (hasStops() && kind !== "blobs") {
    // Between linear, radial and conic the colours stay just where they are
    painting = placed({ ...painting, type: kind });
  } else {
    const { background, name } = painting;
    painting = {
      ...fresh(
        kind,
        items().map((item) => item.color)
      ),
      background,
      name,
    };
  }
  selected = null;
  commit();
}

for (const radio of document.querySelectorAll("input[name=kind]")) {
  radio.addEventListener("change", () => switchKind(radio.value));
}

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
  history.replaceState(null, "", isBlank() ? location.pathname : `#${toHash(painting)}`);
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
  painting = fresh(painting.type);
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
    isBlank() ? "var(--site-gradient)" : layers(painting).join(", ")
  );

  $("empty").hidden = !isBlank() || Boolean(preview);
  $("css").textContent = isBlank() && !painting.background ? "/* paint something! */" : cssText(painting);
  $("undo").disabled = undoStack.length < 2;
  $("redo").disabled = redoStack.length === 0;
  $("copy").disabled = isBlank() && !painting.background;
  $("keep").disabled = isBlank();
  document.querySelector(`input[name=kind][value=${painting.type}]`).checked = true;

  const remixing = painting.name && !isBlank();
  $("remixing").hidden = !remixing;
  if (remixing) {
    $("remixing-link").textContent = painting.name;
    $("remixing-link").href = siteUrl(`/fancy-gradients/#${encodeURIComponent(painting.name)}`);
  }

  renderHandles();
  renderStops();
  renderTools();
}

function dot({ x, y, color, label, index }) {
  const handle = document.createElement("button");
  handle.type = "button";
  handle.className = "handle";
  handle.style.left = `${x}%`;
  if (y !== undefined) handle.style.top = `${y}%`;
  handle.style.setProperty("--handle-color", splitAlpha(color).hex);
  handle.setAttribute("aria-label", label);
  handle.setAttribute("aria-pressed", selected === index);
  handle.dataset.index = index;
  return handle;
}

// A dot on each blob to grab, move and change it; or one in the middle of a
// radial or conic gradient
function renderHandles() {
  if (hasStops()) {
    const middle = dot({ x: painting.x, y: painting.y, color: "#ffffff", label: "the middle" });
    middle.classList.add("handle--middle");
    delete middle.dataset.index;
    middle.dataset.middle = "";
    middle.removeAttribute("aria-pressed");
    handles.replaceChildren(...(painting.type === "linear" ? [] : [middle]));
    return;
  }
  handles.replaceChildren(
    ...painting.blobs.map((blob, index) =>
      dot({
        ...blob,
        label: `blob ${index + 1}, ${splitAlpha(blob.color).hex}, at ${blob.x}% ${blob.y}%`,
        index,
      })
    )
  );
}

// The colour stops, on a bar of their own under the picture
function renderStops() {
  $("stops-field").hidden = !hasStops();
  if (!hasStops()) return;
  stopsBar.style.backgroundImage = layers({ type: "linear", angle: 90, stops: painting.stops })[0];
  stopsBar.replaceChildren(
    ...painting.stops.map((stop, index) =>
      dot({ x: stop.at, color: stop.color, label: `colour ${index + 1}, ${stop.color}, at ${stop.at}%`, index })
    )
  );
  const turn = {
    linear: "drag across the picture to turn it",
    radial: "click or drag on the picture to move its middle",
    conic: "drag across the picture to turn it, or drag its middle",
  }[painting.type];
  $("stops-help").textContent = `click the bar to add a colour, and drag the dots to move them. ${turn}`;
}

// The tools show the chosen blob or stop, or the brush when none is chosen
function renderTools() {
  const source = selected === null ? brushAsBlob() : items()[selected];
  const { hex, alpha } = splitAlpha(source.color);
  controls.color.value = hex;
  controls.opacity.value = Math.round((1 - alpha) * 100);
  $("opacity-value").textContent = `${controls.opacity.value}%`;
  for (const swatch of document.querySelectorAll(".swatch")) {
    swatch.setAttribute("aria-pressed", swatch.dataset.color === hex);
  }

  $("size-field").hidden = hasStops();
  $("shape-field").hidden = hasStops();
  if (!hasStops()) {
    controls.size.value = source.size;
    $("size-value").textContent = `${Math.round(source.size)}%`;
    document.querySelector(`input[name=shape][value=${source.shape || "circle"}]`).checked = true;
  }

  $("angle-field").hidden = !Number.isFinite(painting.angle) || !hasStops();
  if (hasStops() && Number.isFinite(painting.angle)) {
    controls.angle.value = painting.angle;
    $("angle-value").textContent = `${Math.round(painting.angle)}°`;
  }

  const what = hasStops() ? "colour" : "blob";
  $("tools-title").textContent = selected === null ? "brush" : `${what} ${selected + 1}`;
  $("selected-actions").hidden = selected === null;
  $("forward").hidden = hasStops();
  $("backward").hidden = hasStops();
  $("forward").disabled = selected === 0;
  $("backward").disabled = selected === items().length - 1;
  // A gradient needs two colours at least
  $("delete").disabled = hasStops() && painting.stops.length <= 2;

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
  return {
    x: clamp(((event.clientX - rect.left) / rect.width) * 100),
    y: clamp(((event.clientY - rect.top) / rect.height) * 100),
  };
}

// Points the gradient at the pointer, from the middle (0° is up)
function turnTowards(event) {
  const rect = canvas.getBoundingClientRect();
  const middleX = rect.left + (rect.width * (painting.type === "conic" ? painting.x : 50)) / 100;
  const middleY = rect.top + (rect.height * (painting.type === "conic" ? painting.y : 50)) / 100;
  const degrees = (Math.atan2(event.clientY - middleY, event.clientX - middleX) * 180) / Math.PI;
  painting.angle = Math.round((degrees + 90 + 360) % 360);
}

let dragging = null;

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || document.fullscreenElement) return;
  const handle = event.target.closest(".handle");
  if (hasStops()) {
    // Move the middle, or turn it
    const what = handle?.dataset.middle !== undefined || painting.type === "radial" ? "middle" : "angle";
    if (what === "middle" && !handle) Object.assign(painting, pointAt(event));
    if (what === "angle") turnTowards(event);
    dragging = { pointer: event.pointerId, what, moved: !handle };
  } else if (handle) {
    selected = Number(handle.dataset.index);
    dragging = { pointer: event.pointerId, what: "blob", moved: false };
  } else {
    // A new blob, which follows the pointer until it's let go
    painting.blobs.unshift({ ...pointAt(event), ...brushAsBlob() });
    if (painting.blobs[0].shape === "circle") delete painting.blobs[0].shape;
    selected = 0;
    dragging = { pointer: event.pointerId, what: "blob", moved: true, isNew: true };
  }
  preview = null;
  canvas.setPointerCapture(event.pointerId);
  render();
  event.preventDefault();
});

canvas.addEventListener("pointermove", (event) => {
  // Full screen is for looking at it, not painting
  if (document.fullscreenElement) return;
  if (dragging?.pointer === event.pointerId) {
    if (dragging.what === "blob") Object.assign(painting.blobs[selected], pointAt(event));
    if (dragging.what === "middle") Object.assign(painting, pointAt(event));
    if (dragging.what === "angle") turnTowards(event);
    dragging.moved = true;
    render();
  } else if (!dragging && !hasStops() && event.pointerType === "mouse" && !event.target.closest(".handle")) {
    // Show where the next blob would go
    preview = { ...pointAt(event), ...brushAsBlob() };
    render();
  }
});

function stopDragging(event) {
  if (dragging?.pointer !== event.pointerId) return;
  const { moved, isNew } = dragging;
  dragging = null;
  // Something new is only chosen while it's placed, so the brush is free for
  // the next one; click its dot to change it
  if (isNew) selected = null;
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

// ── The colour stops ───────────────────────────────────────────────────────

function stopAt(event) {
  const rect = stopsBar.getBoundingClientRect();
  return clamp(((event.clientX - rect.left) / rect.width) * 100);
}

stopsBar.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  const handle = event.target.closest(".handle");
  if (handle) {
    selected = Number(handle.dataset.index);
  } else {
    painting.stops.push({ color: withAlpha(brush.color, brush.alpha), at: stopAt(event) });
    selected = painting.stops.length - 1;
  }
  dragging = { pointer: event.pointerId, what: "stop", moved: !handle, isNew: !handle };
  stopsBar.setPointerCapture(event.pointerId);
  render();
  event.preventDefault();
});

stopsBar.addEventListener("pointermove", (event) => {
  if (dragging?.pointer !== event.pointerId) return;
  painting.stops[selected].at = stopAt(event);
  dragging.moved = true;
  render();
});

stopsBar.addEventListener("pointerup", stopDragging);
stopsBar.addEventListener("pointercancel", stopDragging);

// ── The dots, from the keyboard ────────────────────────────────────────────
//
// Arrow keys move the chosen dot; delete removes it.

for (const container of [handles, stopsBar]) {
  container.addEventListener("focusin", (event) => {
    const handle = event.target.closest(".handle[data-index]");
    if (handle && selected !== Number(handle.dataset.index)) {
      selected = Number(handle.dataset.index);
      render();
      container.querySelector(`[data-index="${selected}"]`).focus();
    }
  });

  container.addEventListener("keydown", (event) => {
    const handle = event.target.closest(".handle");
    if (!handle) return;
    const isMiddle = handle.dataset.middle !== undefined;
    if ((event.key === "Delete" || event.key === "Backspace") && !isMiddle && selected !== null) {
      event.preventDefault();
      removeSelected();
      return;
    }
    const step = event.shiftKey ? 5 : 1;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!moves[event.key]) return;
    const [dx, dy] = moves[event.key];
    event.preventDefault();
    if (isMiddle) {
      Object.assign(painting, { x: clamp(painting.x + dx), y: clamp(painting.y + dy) });
    } else if (hasStops()) {
      painting.stops[selected].at = clamp(painting.stops[selected].at + (dx || -dy));
    } else {
      const blob = painting.blobs[selected];
      Object.assign(blob, { x: clamp(blob.x + dx), y: clamp(blob.y + dy) });
    }
    commit();
    container.querySelector(isMiddle ? "[data-middle]" : `[data-index="${selected}"]`).focus();
  });
}

$("show-dots").addEventListener("change", (event) => {
  handles.hidden = !event.target.checked;
});

// ── The tools ──────────────────────────────────────────────────────────────

function addSwatches(list, into) {
  for (const color of list) {
    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "swatch";
    swatch.style.backgroundColor = color;
    swatch.dataset.color = color;
    swatch.setAttribute("aria-label", color);
    swatch.addEventListener("click", () => setColor(color));
    into.append(swatch);
  }
}

addSwatches(todaysColors(), $("today"));
addSwatches(colors, $("palette"));

function setColor(hex) {
  brush.color = hex;
  change((item) => (item.color = withAlpha(hex, splitAlpha(item.color).alpha)));
}

/** Changes the chosen blob or stop (if any), and remembers it for the next one */
function change(update, { final = true } = {}) {
  if (selected !== null) {
    update(items()[selected]);
    if (final) commit();
    else render();
  } else {
    renderTools();
  }
}

controls.color.addEventListener("input", () => {
  brush.color = controls.color.value;
  change((item) => (item.color = withAlpha(controls.color.value, splitAlpha(item.color).alpha)), { final: false });
});

controls.opacity.addEventListener("input", () => {
  brush.alpha = 1 - controls.opacity.value / 100;
  $("opacity-value").textContent = `${controls.opacity.value}%`;
  change((item) => (item.color = withAlpha(splitAlpha(item.color).hex, brush.alpha)), { final: false });
});

controls.size.addEventListener("input", () => {
  brush.size = Number(controls.size.value);
  $("size-value").textContent = `${brush.size}%`;
  change((blob) => (blob.size = brush.size), { final: false });
});

controls.angle.addEventListener("input", () => {
  painting.angle = Number(controls.angle.value);
  render();
});
controls.angle.addEventListener("change", commit);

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

// ── The chosen blob or stop ────────────────────────────────────────────────

function deselect() {
  selected = null;
  render();
}

function removeSelected() {
  if (hasStops() && painting.stops.length <= 2) return;
  items().splice(selected, 1);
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
  const { name: _, ...made } = surprise({ type: painting.type });
  painting = placed(made);
  selected = null;
  commit();
});

// ── Sharing ────────────────────────────────────────────────────────────────

$("copy").addEventListener("click", () => copy(cssText(painting), "copied!", $("copy")));

fullScreen(canvas, $("full-screen"));

// Keeping it: give it a name, and it joins the collection in Fancy Gradients,
// which saves it and shows it
const keepDialog = $("keep-dialog");

// A remix keeps the name it came with, so suggest the next one: sunset becomes
// sunset 2, and sunset 2 becomes sunset 3
function nextName(name) {
  const [, base, number] = name.match(/^(.*?)\s+(\d+)$/) || [, name, 1];
  return `${base} ${Number(number) + 1}`;
}

$("keep").addEventListener("click", () => {
  paint($("keep-swatch"), painting);
  $("keep-name").value = painting.name ? nextName(painting.name) : "";
  keepDialog.returnValue = "";
  keepDialog.showModal();
});

for (const button of keepDialog.querySelectorAll("[data-close]")) {
  button.addEventListener("click", () => keepDialog.close());
}

keepDialog.addEventListener("close", () => {
  const name = $("keep-name").value.trim();
  if (keepDialog.returnValue !== "keep" || !name) return;
  location.href = siteUrl(`/fancy-gradients/#keep&${toHash({ ...painting, name })}`);
});

// ── Start ──────────────────────────────────────────────────────────────────

const fromLink = fromHash(location.hash);
if (fromLink) painting = placed(fromLink);
commit();

// A link pasted into the same tab only changes the part after the #, so the
// page doesn't load again: paint it here, as a step that can be undone
addEventListener("hashchange", () => {
  const linked = fromHash(location.hash);
  if (!linked) return;
  painting = placed(linked);
  selected = null;
  commit();
});
