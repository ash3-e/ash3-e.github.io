# Ashe’s GitHub Pages projects

This repository hosts lab tools, course portals, and interactive graphics. Open a live project to use it, or follow its source link to see how it was built.

| Project | What to try | Source |
| --- | --- | --- |
| [Omnikeep](https://ash3-e.github.io/database/landing.html) | Explore the garage showcase and find a compartment by its address. | [Inventory app and showcase](../database/) |
| [Analog & Digital Portal](https://ash3-e.github.io/analog-and-digital-portal/) | Search electronics notes, open a lab PDF, and watch the oscilloscope traces. | [Portal](../analog-and-digital-portal/) |
| [Modern Physics Portal](https://ash3-e.github.io/modern-physics-portal/) | Search course transcripts and read the original pages alongside the equations. | [Portal](../modern-physics-portal/) |
| [Isospin & Flavor](https://ash3-e.github.io/isospin/) | Explore quark flavor in a three-dimensional vector space. | [Visualizer](../isospin/) |
| [Breather](https://ash3-e.github.io/breather/) | Orbit a sine–Gordon surface and follow its motion through time. | [Math, controls, and build guide](../breather/README.md) |
| [Modulus visualizer](https://ash3-e.github.io/modulus-visualizer/) | Explore the dot-pattern renderer and its presets. | [Renderer guide](../modulus-visualizer/README.md) |

## Preview a project locally

With Python 3 installed, run this command from the repository root. Serving from the root preserves project URLs and paths to assets.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/analog-and-digital-portal/` in your browser. To preview another project, replace the path with the one from its live URL. Breather also has a build step for edits to its source. [Breather instructions](../breather/README.md)

## How publication works

A push to `main` starts the Pages workflow. Jekyll builds the repository, and GitHub deploys the resulting site. The root `README.md` supplies the published homepage. This guide lives in `.github/` for readers browsing the repository on GitHub. [Pages workflow](workflows/pages.yml)
