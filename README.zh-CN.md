# GLB 粒子工作台

[English](README.md)

GLB 粒子工作台可以把本地 GLB 模型变成交互式粒子场景。项目可离线运行，使用 Three.js、WebGPU 和 TSL，浏览器无法启用 WebGPU 时会尝试 WebGL 2。你可以替换模型、播放内置动画、滑动点亮或吹散粒子、使用魔法棒光标，以及录制画布。

## 使用方法

用浏览器打开 `index.html`，点击「替换模型」即可加载带有内嵌贴图的本地 GLB。Three.js 已随项目打包。

## 粒子效果参考

- [Hologram Particles VFX 在线演示](https://hologram-particles.vercel.app/) 展示了模型表面采样、粒子吹散与回弹，以及鼠标扫过后的高亮效果。
- [Cortiz 的开源项目](https://github.com/cortiz2894/hologram-particles) 标注原始设计与概念来自 [Igloo Inc.](https://igloo.inc/)。

## 素材授权

默认粒子数据和预览图由 peachyroyalty 的 [Forest House](https://sketchfab.com/3d-models/forest-house-52429e4ef7bf4deda1309364a2cda86f) 转制。原模型经过表面采样、重新着色和粒子渲染。原模型及这些衍生素材遵循 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)，限非商业使用。

Three.js r182 使用 MIT 授权，见 [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt)。
