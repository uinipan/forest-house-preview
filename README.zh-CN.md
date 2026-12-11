# GLB 粒子工作台

[English](README.md)

GLB 粒子工作台可以把本地 GLB 模型变成交互式粒子场景。项目可离线运行，使用 Three.js、WebGPU 和 TSL，浏览器无法启用 WebGPU 时会尝试 WebGL 2。你可以替换模型、播放内置动画、滑动点亮或吹散粒子、使用魔法棒光标，以及录制画布。

## 使用方法

用浏览器打开 `index.html`，点击「替换模型」即可加载带有内嵌贴图的本地 GLB。Three.js 已随项目打包。

## 示例模型

从下表下载 GLB 文件，打开工作台，点击「替换模型」，选中下载好的文件即可。

| 下载 | 原始模型和作者 | 授权 |
| --- | --- | --- |
| [box_aquarium.glb](models/box_aquarium.glb?raw=true) | [Box Aquarium](https://sketchfab.com/3d-models/box-aquarium-3e2c1da5770546c89d2a934eb4ef83b9)，LowPolyBoy | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [halloween.glb](models/halloween.glb?raw=true) | [Halloween!!](https://sketchfab.com/3d-models/halloween-2ec65917ad7f4568850260567172cf10)，LeafChan | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [kawaii_gumball_machine.glb](models/kawaii_gumball_machine.glb?raw=true) | [Kawaii Gumball Machine](https://sketchfab.com/3d-models/kawaii-gumball-machine-36099c4d40a74ca996850a9498a164a6)，MariaDiazLabella | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [watercolor_bird.glb](models/watercolor_bird.glb?raw=true) | [Watercolor Bird](https://sketchfab.com/3d-models/watercolor-bird-b2c20729dd4a4a89b3ee7cf90a795e46)，peachyroyalty | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |

两种授权都要求署名。**CC BY 4.0** 在遵守授权条款的前提下允许商用，**CC BY-NC 4.0** 仅限非商业用途。分享改编版本时请注明改动。

## 粒子效果参考

- [Hologram Particles VFX 在线演示](https://hologram-particles.vercel.app/) 展示了模型表面采样、粒子吹散与回弹，以及鼠标扫过后的高亮效果。
- [Cortiz 的开源项目](https://github.com/cortiz2894/hologram-particles) 标注原始设计与概念来自 [Igloo Inc.](https://igloo.inc/)。

## 素材授权

默认粒子数据和预览图由 peachyroyalty 的 [Forest House](https://sketchfab.com/3d-models/forest-house-52429e4ef7bf4deda1309364a2cda86f) 转制。原模型经过表面采样、重新着色和粒子渲染。原模型及这些衍生素材遵循 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)，限非商业使用。

Three.js r182 使用 MIT 授权，见 [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt)。
