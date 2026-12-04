# Crossover Sketching project page

Static, standalone project site for `/crossover_sketch/` in Thecoder1012.github.io,
built in the same way as `/progressnet/`. No build step or server-side code is
needed: copy this folder to the repository root, next to `progressnet/`, and push.
The repository root already has a `.nojekyll` file.

Page address once pushed: https://thecoder1012.github.io/crossover_sketch/

## What is on the page

In page order:

- **Title** styled as in the paper: "Crossover" letter by letter in the six title
  colours (`strokeCoral` #E2675B, `strokeOrange` #E59F39, `strokeTeal` #2AA697,
  `strokeBlue` #5A8BDA, `strokePurple` #825DCA, `strokePink` #DD5894) and
  "Sketching" in the Augie font, filled and stroked (0.45 pt at the 14.4 pt title
  size). "Sketching" is an outline drawing (`assets/img/sketching.svg`) rendered
  from the paper's own LaTeX macro, so no font file is shipped.
- **Hero**: recorded runs replayed live, parents above the child.
- **Video** (`assets/video/crossover_sketching_4min.mp4`, 22.4 MB) and the abstract.
- **You vs. Crossover Sketching**: six puzzles. Visitors copy parent strokes, move
  and bend them, then reveal our result growing next to theirs. The score is the
  geometric overlap between the two sketches; no model runs in the browser.
- **Method**: the method figure, the three designs, and "Inside a run", a compact
  viewer of eight recorded runs with the referee's log-odds and every approved or
  refused removal.
- **Use cases**, each shown differently:
  - one pair, many targets: pick a word and the child grows;
  - two to five parents: one switch updates six results;
  - parents from different datasets, and unlabelled parents with the names the
    referee gave them;
  - growing sketch datasets: a wall of new categories and new examples.
- **Scenes**: one animated feature scene, twelve still scenes, and four FS-COCO
  scenes (the first grows when it comes into view; the others replay on request).
- **Results**. The BibTeX section is commented out until the arXiv id exists.

Everything drawn on the page comes from recorded runs and supplementary-figure
outputs; no clip is cut from the video except the video itself.

## Links to add later

The Paper, arXiv and Code buttons are in `index.html` as HTML comments, inside
`<div class="links">`. To switch one on, uncomment it:

1. **Paper**: put the PDF next to `index.html` as `paper.pdf`.
2. **arXiv**: replace `ARXIV_ID` in the link.
3. **Code**: replace `https://github.com/USER/REPO`.
4. **BibTeX**: the whole section is commented out at the end of `<main>`. Replace
   `ARXIV_ID`, then uncomment it and the `BibTeX` link in the top bar's `<nav>`.

The page quotes Table 1 (InternVL3 success), the user study and the F1 values
from the submitted paper. Check them against the final arXiv version.

## Files

- `index.html`, `assets/style.css`, `assets/site.js`
- `assets/data/index.js`: run catalogue, page lists, success numbers
- `assets/data/runs/*.js`: 17 recorded runs (every saved step, strokes as
  quantised Bézier control points)
- `assets/data/finals.js`: final states of 12 runs, drawn as still sketches
- `assets/data/gallery_*.js`: results from the supplementary figures
- `assets/video/`: the video
- `assets/img/`: method and comparison figures, video poster, title, favicon, social preview

Data files are plain scripts, so the page also works when `index.html` is opened
straight from disk. Source details are in ASSET-SOURCES.json; checks are in
QUALITY-CHECK.md.
