# Package checks: 4 December 2026

## Checked

- All local links in `index.html` resolve. The Paper, arXiv and Code buttons are
  commented out until those exist.
- The 17 runs, the final states, and the 5 supplementary result sets are present.
- FFmpeg decoded the video without errors: 1920×1080 H.264 with AAC sound, 3:55.
- Headless Chromium at 1440×900 and 390×844, over HTTP and opened from disk:
  - no script errors;
  - the hero replays runs;
  - the game copies, moves, bends and deletes strokes, and its replay and score work;
  - the run viewer plays, scrubs and switches runs, including the 5-parent and
    scene runs;
  - the use cases: the target words, the 2–5 parent switch, the dataset tabs and
    filters, and the close-up dialog;
  - the scenes: the feature scene loops while visible and the FS-COCO replays work;
  - the result bars fill in.
- The page does not scroll sideways on a phone.
- With reduced motion on, every animation shows its final frame.
- The title matches the paper's `\titlecrossover` / `\titlesketching` macros: the
  colours come from the stroke-colour words in the supplementary PDF, and the Augie
  word was rendered by pdflatex from the macro itself.

## Not checked

- Safari and Firefox, and real phones.
- The page as served from github.io, which needs pushing first.
- Google Fonts (Figtree and Patrick Hand) could not be fetched in the test
  environment, so the screenshots used locally installed Google Sans and Patrick Hand.
  Visitors see Google Sans only if it is installed on their machine, and Figtree
  otherwise. Labels use Ink Free on Windows and Patrick Hand elsewhere.
- Figures and numbers against the final arXiv PDF.
