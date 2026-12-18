# Phase 9 Batch A visual captures

Left: original Stitch HTML. Right: implemented classroom with real local fixture data. Both captures use the same IBM Plex Sans Arabic and Material Symbols fonts and the viewport shown. Original HTML is unchanged.

| Screen | Viewport | Raw RGB mean absolute difference |
|---|---:|---:|
| p10-01 | 390×844 | 28.63/255 |
| p10-01 | 1024×1024 | 28.12/255 |
| p10-02 | 390×844 | 34.99/255 |
| p10-02 | 1024×1024 | 15.37/255 |
| p10-03 | 390×844 | 28.73/255 |
| p10-03 | 1024×1024 | 15.44/255 |
| p10-04 | 390×844 | 35.42/255 |
| p10-04 | 1024×1024 | 25.48/255 |
| p10-05 | 390×844 | 56.26/255 |
| p10-05 | 1024×1024 | 30.72/255 |
| p10-06 | 390×844 | 30.48/255 |
| p10-06 | 1024×1024 | 16.45/255 |

The raw metric is **not a pixel-perfect fidelity score**: the static references contain fictional names, media, letter cards, and network values. Implementation captures use an authorized local lesson, actual participant count and media state, and a blank shared board until a teacher provides content. Device permissions and room state also differ. Compare the side-by-side images for layout differences; these data differences should not be corrected with fake records.
