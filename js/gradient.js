// A gradient as data, shared by fancy-gradients and gradient-painter (keep the
// two copies the same). Three types:
//
//   { type: "blobs", background?, blobs: [{ x, y, color, size, shape? }] }
//     Soft spots of colour, each fading to transparent: x and y say where
//     (in %), size how far it reaches (in %), shape is "circle" or "ellipse".
//   { type: "linear", angle, stops: [{ color }] }
//   { type: "radial", stops: [{ color }] }
//
// Colours are hex: #rrggbb, or #rrggbbaa to see through them.

/** The CSS for one blob */
export function blobCss({ x, y, color, size, shape }) {
  const at = `${shape === "ellipse" ? "" : "circle "}at ${round(x)}% ${round(y)}%`;
  return `radial-gradient(${at}, ${color}, transparent ${round(size)}%)`;
}

/** The background-image layers, top one first */
export function layers(gradient) {
  const stops = () => gradient.stops.map((stop) => stop.color).join(", ");
  switch (gradient.type) {
    case "blobs":
      return gradient.blobs.map(blobCss);
    case "linear":
      return [`linear-gradient(${gradient.angle}deg, ${stops()})`];
    case "radial":
      return [`radial-gradient(circle, ${stops()})`];
    default:
      return [];
  }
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

/** The gradient as the part of a link after the # */
export function toHash(gradient) {
  const hex = (color) => color.replace("#", "");
  const parts = gradient.name ? [`name=${encodeURIComponent(gradient.name)}`] : [];
  if (gradient.type === "blobs") {
    if (gradient.background) parts.push(`bg=${hex(gradient.background)}`);
    const blobs = gradient.blobs.map((blob) => {
      const fields = [round(blob.x), round(blob.y), round(blob.size), hex(blob.color)];
      if (blob.shape === "ellipse") fields.push("e");
      return fields.join(",");
    });
    parts.push(`blobs=${blobs.join(";")}`);
  } else {
    parts.push(gradient.type === "linear" ? `linear=${gradient.angle}` : gradient.type);
    parts.push(`stops=${gradient.stops.map((stop) => hex(stop.color)).join(";")}`);
  }
  return parts.join("&");
}

/** The gradient in a link's #, or null if there isn't one */
export function fromHash(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const color = (value) => (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value) ? `#${value.toLowerCase()}` : null);
  const name = params.get("name") || undefined;
  const stops = () => (params.get("stops") || "").split(";").map(color).filter(Boolean);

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
    return { type: "blobs", name, background: color(params.get("bg")) || undefined, blobs };
  }
  if (params.has("linear") || params.has("radial")) {
    const colors = stops();
    if (colors.length < 2) return null;
    const gradient = {
      type: params.has("linear") ? "linear" : "radial",
      name,
      stops: colors.map((c) => ({ color: c })),
    };
    if (gradient.type === "linear") gradient.angle = Number(params.get("linear")) || 0;
    return gradient;
  }
  return null;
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
