# GLB Particle Studio

[简体中文](README.zh-CN.md)

GLB Particle Studio turns local GLB models into interactive particle scenes. It runs offline and uses Three.js, WebGPU, and TSL, with a WebGL 2 fallback. You can swap models, play embedded animations, sweep over particles to light them up or scatter them, use a magic wand cursor, and record the canvas.

## Getting started

Open `index.html` in a browser. Click **替换模型** (Replace Model) to load a local GLB with embedded textures. Three.js is included in the project.

## Sample models

Download a GLB from the table, then open the workbench and choose the downloaded file with **替换模型** (Replace Model).

| Download | Original model and creator | License |
| --- | --- | --- |
| [box_aquarium.glb](models/box_aquarium.glb?raw=true) | [Box Aquarium](https://sketchfab.com/3d-models/box-aquarium-3e2c1da5770546c89d2a934eb4ef83b9) by LowPolyBoy | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [halloween.glb](models/halloween.glb?raw=true) | [Halloween!!](https://sketchfab.com/3d-models/halloween-2ec65917ad7f4568850260567172cf10) by LeafChan | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [kawaii_gumball_machine.glb](models/kawaii_gumball_machine.glb?raw=true) | [Kawaii Gumball Machine](https://sketchfab.com/3d-models/kawaii-gumball-machine-36099c4d40a74ca996850a9498a164a6) by MariaDiazLabella | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [watercolor_bird.glb](models/watercolor_bird.glb?raw=true) | [Watercolor Bird](https://sketchfab.com/3d-models/watercolor-bird-b2c20729dd4a4a89b3ee7cf90a795e46) by peachyroyalty | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |

Both licenses require attribution. **CC BY 4.0** allows commercial use under its terms. **CC BY-NC 4.0** limits use to noncommercial purposes. When sharing an adaptation, indicate any changes.

## Particle effect references

- [Hologram Particles VFX live demo](https://hologram-particles.vercel.app/) demonstrates surface sampling, particle scattering and spring-back, and cursor-driven highlights.
- [Cortiz's open-source implementation](https://github.com/cortiz2894/hologram-particles) credits [Igloo Inc.](https://igloo.inc/) for the original design and concept.

## Asset licenses

The default particle data and preview image are derived from [Forest House](https://sketchfab.com/3d-models/forest-house-52429e4ef7bf4deda1309364a2cda86f) by peachyroyalty. The model was surface-sampled, recolored, and rendered as particles. The original model and these derived assets are licensed for noncommercial use under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).

Three.js r182 is available under the MIT License. See [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt).
