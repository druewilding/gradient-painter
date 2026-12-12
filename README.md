# Gradient Painter

Paint your own CSS gradients, with soft blobs of colour, lines, circles and
colour wheels, then copy the CSS.

**Paint one at [druewilding.com/gradient-painter](https://www.druewilding.com/gradient-painter/)**

![A soft painting of pink, purple, turquoise and orange, with the title Gradient Painter](og-image.png)

There are four kinds of gradient to paint:

- **Blobs**: click or tap to put down a spot of colour, and drag it about.
  Each one can be bigger or smaller, round or stretchy, and see-through.
- **Linear**: colours in a line. Click the picture to turn it.
- **Radial**: colours in rings. Click the picture to move the middle.
- **Conic**: colours round a middle, like a colour wheel.

Linear, radial and conic gradients have a bar of colour stops: click it to add
a colour, drag a stop to move it, and put two stops together for a sharp edge.

Pick colours from a palette of 84, from the day's colours by
[daily-color](https://www.druewilding.com/daily-color/), or any colour at all.
There's undo and redo (⌘Z and ⇧⌘Z), full screen, a background colour, and
_surprise me_ for something new to start from.

The painting is kept in the page's link, so you can come back to it or share
it. Any gradient from [Fancy Gradients](https://www.druewilding.com/fancy-gradients/)
can be remixed here. When you like one, _keep it_: give it a name, and it joins
the collection in Fancy Gradients, saved in your browser only.

## Making changes

The page is plain HTML, CSS and JavaScript, styled with
[klods-css](https://www.npmjs.com/package/klods-css), with no build step.

```sh
npm install
npm run dev      # http://localhost:7180
npm run lint     # ESLint, fixing what it can
npm run format   # Prettier
```

`js/gradient.js`, `js/generate.js`, `js/site.js` and `css/site.css` are shared
with Fancy Gradients, so keep the two copies the same. When the two run on
your own computer, the links between them go to each other's dev server (Fancy
Gradients is on port 7071).

Releases are made by release-please, and each one is put on GitHub Pages by
the deploy-please workflow.
