# Phase 9 Batch A visual captures

Left: original Stitch HTML. Right: implemented classroom with real local fixture data. Both captures use the same IBM Plex Sans Arabic and Material Symbols fonts and the viewport shown. Original HTML is unchanged.

| Screen | Viewport | Raw RGB mean absolute difference |
|---|---:|---:|
| p10-01 | 390×844 | 28.63/255 |
| p10-01 | 1024×1024 | 28.12/255 |
| p10-02 | 390×844 | 34.99/255 |
| p10-02 | 1024×1024 | 15.37/255 |
| p10-03 | 390×844 | 27.55/255 |
| p10-03 | 1024×1024 | 14.90/255 |
| p10-04 | 390×844 | 35.41/255 |
| p10-04 | 1024×1024 | 24.45/255 |
| p10-05 | 390×844 | 56.00/255 |
| p10-05 | 1024×1024 | 30.47/255 |
| p10-06 | 390×844 | 28.84/255 |
| p10-06 | 1024×1024 | 15.80/255 |

The raw metric is **not a pixel-perfect fidelity score**: the static references contain fictional names, media, letter cards, and network values. Implementation captures use an authorized local lesson, actual participant count and media state, and a blank shared board until a teacher provides content. Device permissions and room state also differ. Compare the side-by-side images for layout differences; these data differences should not be corrected with fake records.

The largest mobile difference is p10-05: its reference includes five illustrated participants and a story activity, while the verified local room contains one teacher, one student, and no shared story. p10-01/02 also differ because the local camera was off and the reference shows a child portrait. The live room retains additional functional clock, drawing, media, moderation, and writing controls; their visible placement remains a layout deviation, especially on mobile. A final visual sign-off should use approved classroom content and real participant media in a controlled test room.
