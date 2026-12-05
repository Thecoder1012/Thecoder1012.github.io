# Draw Once, Tell the Story — project page

Static, standalone project site for `/draw_once_storyboard/` in
`Thecoder1012.github.io`, built the same way as `/crossover_sketch/`: no build
step, no server-side code, no dependencies. Copy this folder to the repository
root, next to `crossover_sketch/`, and push. The repository root already has
`.nojekyll`.

Page address once pushed: https://thecoder1012.github.io/draw_once_storyboard/

Nothing is missing — unzip and push.

## The video

`assets/video/draw_once.mp4` is the supplementary video, re-encoded for the web
the way the crossover page's video was: H.264 CRF 26, `+faststart` so it streams
rather than downloads, AAC 128 kbps stereo. 4 min, 1920×1080 at 30 fps, 46.3 MB → 18.6 MB. The poster is its frame at 1 s.

```
ffmpeg -i INPUT.mp4 -c:v libx264 -crf 26 -preset medium -pix_fmt yuv420p \
       -profile:v high -level 4.0 -movflags +faststart -c:a aac -b:a 128k -ac 2 \
       assets/video/draw_once.mp4
ffmpeg -i assets/video/draw_once.mp4 -ss 1 -frames:v 1 -q:v 3 assets/img/video-poster.jpg
```

## What is on the page

Qualitative only — no table, no metric, no number anywhere, and captions kept to
one line.

1. **Hero** — title, authors, links, and the teaser (Fig. 1).
2. **Video** — the supplementary video.
3. **Abstract** — the paper's abstract, with the quantitative sentence dropped.
4. **Method** — Fig. 2 (the three problems), Fig. 3 (overview), three stage
   cards, then the CPI mechanism and the why-CPI comparison side by side.
5. **Results** — the two full ten-shot storyboards, the multi-shot and
   single-shot comparisons, what a waypoint changes, and the two
   sketch-as-a-tool cases.
6. **ControlSketch-Story** — the supplementary's tier table, with a Shots
   column added, a summary row carrying the measured facts, and the three
   DrawVideo subsets underneath for contrast. Then the download link. Nothing
   else.
7. **BibTeX** — commented out until the arXiv id exists.

Every figure opens full size on click.

## Links to switch on later

The Paper and arXiv buttons are HTML comments inside `<div class="links">`.
Uncomment one to switch it on:

1. **Paper** — put the PDF next to `index.html` as `paper.pdf`.
2. **arXiv** — replace `ARXIV_ID`.
3. **Code** — already on, pointing at `Thecoder1012/draw_once_msstoryboard`.
4. **BibTeX** — replace `ARXIV_ID`, then uncomment the section at the end of
   `<main>` and the `BibTeX` link in the top bar's `<nav>`.

## Figure provenance

All figures are rendered from the arXiv source, no redrawing or upscaling:

| file | source |
|---|---|
| `fig/teaser.webp` | `fig01_multichar_v5.pdf` |
| `fig/why.webp` | `fig02_intro_v3.pdf` |
| `fig/overview.webp` | `fig03_methodology_visual_v4.pdf` |
| `fig/cpi_mech.webp` | `fig04_cpi_mech_finetuned.pdf` |
| `fig/cpi_comp.webp` | `fig05b_cpi_comp_clean.pdf` |
| `fig/singleshot.webp` | `fig06_singleshot_comp.pdf` |
| `fig/multishot.webp` | `fig07_comparison_with_vace_v8.pdf` |
| `fig/awi.webp` | `fig10_awi_qual_final.pdf` |
| `fig/scene.webp` | `fig11_scene_v2.pdf` |
| `fig/shotedit.webp` | `fig12_shotedit_v2.pdf` |
| `fig/story_girl.webp` | `supp/supp_story_girl.pdf` |
| `fig/story_angel.webp` | `supp/supp_story_angel.pdf` |

Rasterised at 260–480 dpi with `pdftoppm`, downscaled to 1500–2600 px wide and
saved as WebP at quality 86. `fig09_awi_quant_v2.pdf` is deliberately left out:
it is the quantitative AWI figure.

Everything in the benchmark table comes from the supplementary's
`tab:controlsketch_story`, except the Shots column and the summary row's last
cell, which were measured over all 207 stories in `controlsketch_story.zip`:
every story has exactly ten shots, every sketch is a 512×512 PNG, and the 2,070
story prompts and 2,070 appearance prompts average 50 and 130 words.

Logos and favicon are carried over from `crossover_sketch`; the social preview is
cut from the teaser.

## Files

- `index.html`, `assets/style.css`, `assets/site.js`
- `assets/img/fig/` — the paper figures
- `controlsketch_story.zip` — the dataset, served from the page
- `assets/video/draw_once.mp4` — the project video

Total: about 30 MB — 18.6 MB video, 8.1 MB dataset, 3 MB figures and page.
Both large files are well under GitHub's 100 MB per-file limit.

## The dataset download

`controlsketch_story.zip` (8.1 MB) sits next to `index.html` and is linked from
the hero's **Dataset** button and from the download button in the benchmark
section, both as `./controlsketch_story.zip`. It unzips to one folder per story, each with one `sketch/<id>.png`, ten
`story/*.txt` and ten `static_prompt/*.txt`, plus a README.

If you would rather host it off the repository (Hugging Face, Drive), replace
those two `href`s with the external URL and delete the zip from the folder —
nothing else changes.
