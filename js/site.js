// What every page of the gradient minisite shares (keep the copies in
// fancy-gradients and gradient-painter the same).

// The minisite is two repos, each served on its own port by `npm run dev`. On
// the real site they're neighbours at druewilding.com/<repo>/.
const devPorts = { "fancy-gradients": 7071, "gradient-painter": 7180 };

/** A link to a page in the minisite, e.g. siteUrl("/gradient-painter/#…") */
export function siteUrl(path) {
  if (!["localhost", "127.0.0.1"].includes(location.hostname)) return path;
  const [, repo, rest] = path.match(/^\/([^/]+)\/(.*)$/) || [];
  return devPorts[repo] ? `http://${location.hostname}:${devPorts[repo]}/${rest}` : path;
}

// Point the nav at the other repo's dev server when running locally
for (const link of document.querySelectorAll("a[href^='/']")) {
  link.href = siteUrl(link.getAttribute("href"));
}

/** Shows a short message in the corner for a few seconds */
export function toast(message) {
  let region = document.querySelector(".klods-toast-region");
  if (!region) {
    region = document.createElement("div");
    region.className = "klods-toast-region";
    region.setAttribute("role", "status");
    document.body.append(region);
  }
  const item = document.createElement("div");
  item.className = "klods-toast klods-toast--success";
  item.innerHTML = '<div class="klods-toast__body"></div>';
  item.firstChild.textContent = message;
  region.append(item);
  setTimeout(() => {
    item.setAttribute("data-dismissing", "");
    item.addEventListener("animationend", () => item.remove(), { once: true });
    setTimeout(() => item.remove(), 500);
  }, 2500);
}

const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>';

/** Copies text, and says so; a button that did it shows a tick for a moment */
export async function copy(text, message = "copied!", button = null) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
    if (button?.classList.contains("css-box__copy") && !button.dataset.copied) {
      const icon = button.innerHTML;
      button.dataset.copied = "";
      button.innerHTML = tick;
      setTimeout(() => {
        button.innerHTML = icon;
        delete button.dataset.copied;
      }, 1500);
    }
  } catch {
    toast("couldn't copy, sorry: select it and copy it yourself");
  }
}

/** Makes a button show the element full screen (or hides it, where that's not possible) */
export function fullScreen(element, button) {
  const exit = element.querySelector(".exit-full-screen");
  if (!element.requestFullscreen) {
    button.hidden = true;
    return;
  }
  button.addEventListener("click", () => element.requestFullscreen());
  exit?.addEventListener("click", () => document.exitFullscreen());
}
