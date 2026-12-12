// A gradient as data, shared by fancy-gradients and gradient-painter (keep the
// two copies the same). Four types:
//
//   { type: "blobs", background?, blobs: [{ x, y, color, size, shape? }] }
//     Soft spots of colour, each fading to transparent: x and y say where
//     (in %), size how far it reaches (in %), shape is "circle" or "ellipse".
//   { type: "linear", angle, stops }
//   { type: "radial", x?, y?, stops }       from a centre (the middle if not given)
//   { type: "conic", angle, x, y, stops }   round a centre, like a colour wheel
//
// Stops are [{ color, at? }]: at is where along the way (in %). Without it,
// the colours are spread out evenly.
// Colours are hex: #rrggbb, or #rrggbbaa to see through them.

/** The CSS for one blob */
export function blobCss({ x, y, color, size, shape }) {
  const at = `${shape === "ellipse" ? "" : "circle "}at ${round(x)}% ${round(y)}%`;
  return `radial-gradient(${at}, ${color}, transparent ${round(size)}%)`;
}

/** The background-image layers, top one first */
export function layers(gradient) {
  const stops = stopList(gradient.stops || []);
  const centre = (fallback) =>
    Number.isFinite(gradient.x) ? ` at ${round(gradient.x)}% ${round(gradient.y)}%` : fallback;
  switch (gradient.type) {
    case "blobs":
      return gradient.blobs.map(blobCss);
    case "linear":
      return [`linear-gradient(${round(gradient.angle)}deg, ${stops})`];
    case "radial":
      return [`radial-gradient(circle${centre("")}, ${stops})`];
    case "conic":
      return [`conic-gradient(from ${round(gradient.angle)}deg${centre(" at 50% 50%")}, ${stops})`];
    default:
      return [];
  }
}

/** Stops in order, with where they are if they say */
function stopList(stops) {
  const placed = stops.length > 0 && stops.every((stop) => Number.isFinite(stop.at));
  if (!placed) return stops.map((stop) => stop.color).join(", ");
  return [...stops]
    .sort((a, b) => a.at - b.at)
    .map((stop) => `${stop.color} ${round(stop.at)}%`)
    .join(", ");
}

/** Gives every stop a place, spreading out any that haven't got one */
export function placeStops(stops) {
  return stops.map((stop, i) => ({
    ...stop,
    at: Number.isFinite(stop.at) ? stop.at : stops.length > 1 ? Math.round((i / (stops.length - 1)) * 100) : 0,
  }));
}

/** Paints the gradient on an element */
export function paint(element, gradient) {
  element.style.backgroundColor = gradient.background || "";
  element.style.backgroundImage = layers(gradient).join(", ") || "none";
}

/** The CSS to copy, as a rule for the selector */
export function cssText(gradient, selector = ".fancy") {
  const lines = [`${selector} {`];
  if (gradient.background) lines.push(`  background-color: ${gradient.background};`);
  const images = layers(gradient);
  if (images.length === 1) lines.push(`  background-image: ${images[0]};`);
  if (images.length > 1) lines.push(`  background-image:\n    ${images.join(",\n    ")};`);
  lines.push("}");
  return lines.join("\n");
}

// ── Links ──────────────────────────────────────────────────────────────────
//
// A gradient fits in the part of a link after the #, so it can be shared, e.g.
//   #bg=3a2d5d&blobs=30,30,70,ff00ff99;80,60,60,00ffff99
//   #linear=90&stops=7b4397;dc2430
//   #conic=45&at=50,50&stops=ff0000@0;0000ff@50;ff0000@100

/** The gradient as the part of a link after the # */
export function toHash(gradient) {
  const hex = (color) => color.replace("#", "");
  const parts = gradient.name ? [`name=${encodeURIComponent(gradient.name)}`] : [];
  if (gradient.background) parts.push(`bg=${hex(gradient.background)}`);
  if (gradient.type === "blobs") {
    const blobs = gradient.blobs.map((blob) => {
      const fields = [round(blob.x), round(blob.y), round(blob.size), hex(blob.color)];
      if (blob.shape === "ellipse") fields.push("e");
      return fields.join(",");
    });
    parts.push(`blobs=${blobs.join(";")}`);
  } else {
    if (gradient.type === "radial") parts.push("radial");
    else parts.push(`${gradient.type}=${round(gradient.angle)}`);
    if (Number.isFinite(gradient.x)) parts.push(`at=${round(gradient.x)},${round(gradient.y)}`);
    const stops = gradient.stops.map(
      (stop) => hex(stop.color) + (Number.isFinite(stop.at) ? `@${round(stop.at)}` : "")
    );
    parts.push(`stops=${stops.join(";")}`);
  }
  return parts.join("&");
}

/** The gradient in a link's #, or null if there isn't one */
export function fromHash(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const color = (value) => (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value || "") ? `#${value.toLowerCase()}` : null);
  const name = params.get("name") || undefined;
  const background = color(params.get("bg")) || undefined;

  if (params.has("blobs")) {
    const blobs = params
      .get("blobs")
      .split(";")
      .map((text) => {
        const [x, y, size, hex, shape] = text.split(",");
        const blob = { x: clamp(+x, 0, 100), y: clamp(+y, 0, 100), size: clamp(+size, 1, 200), color: color(hex) };
        if (shape === "e") blob.shape = "ellipse";
        return blob;
      })
      .filter((blob) => blob.color && [blob.x, blob.y, blob.size].every(Number.isFinite));
    return { type: "blobs", name, background, blobs };
  }

  const type = ["linear", "radial", "conic"].find((kind) => params.has(kind));
  if (!type) return null;
  const stops = (params.get("stops") || "")
    .split(";")
    .map((text) => {
      const [hex, at] = text.split("@");
      const stop = { color: color(hex) };
      if (at !== undefined && Number.isFinite(+at)) stop.at = clamp(+at, 0, 100);
      return stop;
    })
    .filter((stop) => stop.color);
  if (stops.length < 2) return null;
  const gradient = { type, name, background, stops };
  if (type !== "radial") gradient.angle = Number(params.get(type)) || 0;
  const [x, y] = (params.get("at") || "").split(",").map(Number);
  if (Number.isFinite(x) && Number.isFinite(y) && params.has("at")) {
    gradient.x = clamp(x, 0, 100);
    gradient.y = clamp(y, 0, 100);
  }
  return gradient;
}

// ── Colours ────────────────────────────────────────────────────────────────

/** #rrggbbaa → { hex: "#rrggbb", alpha: 0–1 } */
export function splitAlpha(color) {
  const alpha = color.length === 9 ? parseInt(color.slice(7), 16) / 255 : 1;
  return { hex: color.slice(0, 7), alpha };
}

/** #rrggbb and 0–1 → #rrggbb, or #rrggbbaa if it's see-through */
export function withAlpha(hex, alpha) {
  if (alpha >= 1) return hex.slice(0, 7);
  return (
    hex.slice(0, 7) +
    Math.round(clamp(alpha, 0, 1) * 255)
      .toString(16)
      .padStart(2, "0")
  );
}

function round(n) {
  return Math.round(n * 10) / 10;
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}
