# GLB Particle Studio

[简体中文](README.zh-CN.md)

GLB Particle Studio turns local GLB models into interactive particle scenes. It runs offline and uses Three.js, WebGPU, and TSL, with a WebGL 2 fallback. You can swap models, play embedded animations, sweep over particles to light them up or scatter them, use a magic wand cursor, and record the canvas.

## Getting started

Open `index.html` in a browser. Click **替换模型** (Replace Model) to load a local GLB with embedded textures. Three.js is included in the project.

## Particle effect references

- [Hologram Particles VFX live demo](https://hologram-particles.vercel.app/) demonstrates surface sampling, particle scattering and spring-back, and cursor-driven highlights.
- [Cortiz's open-source implementation](https://github.com/cortiz2894/hologram-particles) credits [Igloo Inc.](https://igloo.inc/) for the original design and concept.

## Asset licenses

The default particle data and preview image are derived from [Forest House](https://sketchfab.com/3d-models/forest-house-52429e4ef7bf4deda1309364a2cda86f) by peachyroyalty. The model was surface-sampled, recolored, and rendered as particles. The original model and these derived assets are licensed for noncommercial use under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).

Three.js r182 is available under the MIT License. See [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt).
