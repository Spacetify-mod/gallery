# Showcase mockups

`mockup.py` draws the picture of a theme for its `showcase/` folder: the
same simplified Spotify as on every other showcase, dressed by the theme's
own `theme.css` and `colors.toml`. It is never a screenshot: covers are
gradients of the theme's colours and text is drawn as bars, so nothing from
an account, a song or an album ends up in the gallery.

The mockup carries Spotify's hooks (`.Root`, `.main-view-container`,
`#global-nav-bar`, `data-testid="now-playing-bar"`, `play-button`,
`progress-bar`...), so glass panels, backgrounds and glows show as they do
in Spotify. Animated themes get an animated `.webp`: the page is
photographed frame by frame, each time with every animation stopped at a
given moment.

## What it needs

- Python 3.11 or later, and Pillow: `pip install pillow`
- Microsoft Edge or Google Chrome (found by itself, or `--browser PATH`)

## Use

From the root of the repository:

```sh
python tools/mockups/mockup.py THEME-ID --still      # a still picture
python tools/mockups/mockup.py THEME-ID              # an animation
```

It writes `gallery/mods/THEME-ID/showcase/1-home.webp` (or `--out PATH`) and
prints its SHA-256, to put in `gallery/index.json`. The gallery takes
pictures up to 1 MB: the quality is lowered by itself until it fits.

| Option | Meaning | Default |
| --- | --- | --- |
| `--start` | first moment, in ms of the theme's animations | 0 |
| `--frames` | pictures in the animation | 30 |
| `--step` | ms of the theme between two pictures | 100 |
| `--delay` | ms each picture is shown | 100 |
| `--pingpong` | play forward then back, for themes that sway | off |
| `--still` | one picture only, at `--start` | off |

A `--step` larger than `--delay` speeds a slow animation up. Pick `--start`
to catch a moment that only comes now and then, such as a shooting star.

The animated themes of the gallery were made with:

```sh
python tools/mockups/mockup.py nebuleuse --start 2900 --frames 30 --step 80 --delay 80
python tools/mockups/mockup.py neon-84 --frames 20 --step 80 --delay 80
python tools/mockups/mockup.py aurore --frames 24 --step 300 --delay 100 --pingpong
python tools/mockups/mockup.py braise --frames 30 --step 120 --delay 80
```
