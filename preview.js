const canvas = document.querySelector("canvas");
const status = document.querySelector("#status");
const autoRotate = document.querySelector("#auto-rotate");
const rotationRate = document.querySelector("#rotation-rate");
const interaction = document.querySelector("#interaction");
const interactionHint = document.querySelector("#interaction-hint");
const strengthLabel = document.querySelector("#strength-label");
const scatterRangeControl = document.querySelector("#scatter-range-control");
const scatterRange = document.querySelector("#scatter-range");
const scatterRangeValue = document.querySelector("#scatter-range-value");
const controls = Object.fromEntries(
  ["palette", "size", "motion", "push"].map(id => [id, document.getElementById(id)])
);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const ease = (value, target, rate, dt) => value + (target - value) * -Math.expm1(-rate * dt);

function enableFullscreen() {
  const page = document.querySelector("#preview-page");
  const toggle = document.querySelector("#fullscreen-toggle");
  if (!document.fullscreenEnabled || typeof page.requestFullscreen !== "function") return;

  function update() {
    toggle.textContent = document.fullscreenElement === page ? "退出全屏" : "全屏";
  }
  toggle.hidden = false;
  update();
  document.addEventListener("fullscreenchange", update);
  toggle.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement === page) await document.exitFullscreen();
      else await page.requestFullscreen();
    } catch {
      toggle.textContent = "全屏不可用";
    }
  });
}

async function run() {
  const graphics = await window.createParticleRenderer(canvas, 150000);
  canvas.dataset.renderer = graphics.backend;
  const raw = Uint8Array.from(atob(window.forestParticles), value => value.charCodeAt(0));
  const defaultPoints = new Float32Array(raw.buffer);
  let pointCount = defaultPoints.length / 6;
  graphics.setPoints(defaultPoints);

  let yaw = 1.51;
  let pitch = 0.42;
  let zoom = Math.log(0.94);
  let targetYaw = yaw;
  let targetPitch = pitch;
  let targetZoom = zoom;
  let autoSpeed = 0;
  let yawVelocity = 0;
  let pitchVelocity = 0;
  let drag = null;
  let touchBrush = null;
  let hover = null;
  let pointerX = 0;
  let pointerY = 0;
  let energy = 0;
  let pointerImpulse = 0;
  let lastFrame;
  let animationTime = 0;
  let needsResize = true;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let lightMode;
  let rotationSpeed = 0;
  function setRotationSpeed() {
    const rpm = Number(autoRotate.value);
    rotationSpeed = rpm * Math.PI / 30;
    rotationRate.value = rpm ? `${rpm} 圈/分` : "停止";
  }
  autoRotate.addEventListener("input", setRotationSpeed);
  setRotationSpeed();
  function setScatterRange() {
    scatterRangeValue.value = `${scatterRange.value}%`;
  }
  scatterRange.addEventListener("input", setScatterRange);
  setScatterRange();

  function setInteraction() {
    lightMode = interaction.value === "light";
    interactionHint.textContent = lightMode
      ? "用鼠标或手指扫过小屋，点亮沿途粒子"
      : "移动鼠标拨开粒子，拖动旋转，滚轮缩放";
    strengthLabel.textContent = lightMode ? "亮度" : "推力";
    scatterRangeControl.hidden = lightMode;
    touchBrush = null;
    hover = null;
    energy = pointerImpulse = 0;
  }
  interaction.addEventListener("change", setInteraction);
  setInteraction();

  const modelFile = document.querySelector("#model-file");
  const modelName = document.querySelector("#model-name");
  const restoreModel = document.querySelector("#restore-model");
  const density = document.querySelector("#density");
  const densityValue = document.querySelector("#density-value");
  const modelParts = document.querySelector("#model-parts");
  const modelPartsControl = document.querySelector("#model-parts-control");
  const animationControls = document.querySelector("#animation-controls");
  const animationPlay = document.querySelector("#animation-play");
  const animationTimeInput = document.querySelector("#animation-time");
  const creditLinks = document.querySelectorAll("[data-default-credit]");
  const defaultModel = { points: defaultPoints, autoCount: defaultPoints.length / 6 };
  let currentModel = defaultModel;
  let availablePoints = defaultPoints.length / 6;
  let modelRequest = 0;
  let customModel = false;
  let visiblePoints;
  let visibleIndices;
  let clipTime = 0;
  let lastPose = -1;
  let poseDirty = false;
  let playing = false;

  function setPlaying(value) {
    playing = value;
    animationPlay.textContent = value ? "暂停" : "播放";
  }
  animationPlay.addEventListener("click", () => {
    if (currentModel.animation) setPlaying(!playing);
  });
  animationTimeInput.addEventListener("input", () => {
    clipTime = Number(animationTimeInput.value);
    poseDirty = true;
    setPlaying(false);
  });

  function applyDensity() {
    const manual = Number(density.value) * 1000;
    pointCount = Math.min(availablePoints, manual || currentModel.autoCount);
    densityValue.value = `${manual ? "" : "自动 · "}${pointCount.toLocaleString()}`;
    poseDirty = true;
  }
  density.addEventListener("input", applyDensity);
  applyDensity();

  function displayPart() {
    const { points, groups, animation } = currentModel;
    const [mode, index] = modelParts.value.split(":");
    visiblePoints = animation ? points.slice() : points;
    visibleIndices = null;
    if (mode !== "all" && groups) {
      const groupIndex = Number(index);
      visiblePoints = new Float32Array(points.length);
      if (animation) visibleIndices = new Uint32Array(groups.length);
      let offset = 0;
      for (let i = 0; i < groups.length; i++) {
        if ((groups[i] === groupIndex) !== (mode === "only")) continue;
        const start = i * 6;
        if (visibleIndices) visibleIndices[offset / 6] = i;
        for (let channel = 0; channel < 6; channel++) visiblePoints[offset++] = points[start + channel];
      }
      visiblePoints = visiblePoints.subarray(0, offset);
    }
    graphics.setPoints(visiblePoints);
    availablePoints = visiblePoints.length / 6;
    applyDensity();
  }
  modelParts.addEventListener("change", displayPart);

  function displayModel(model, name, isCustom) {
    currentModel = model;
    animationControls.hidden = !model.animation;
    animationTimeInput.max = model.animation?.duration ?? 0;
    animationTimeInput.value = 0;
    clipTime = 0;
    lastPose = -1;
    setPlaying(Boolean(model.animation) && !reducedMotion.matches);
    const names = model.groupNames ?? [];
    const all = new Option("全部", "all");
    modelParts.replaceChildren(all);
    if (names.length > 1) {
      for (const [mode, title] of [["only", "仅显示"], ["hide", "隐藏"]]) {
        const group = document.createElement("optgroup");
        group.label = title;
        names.forEach((label, index) => group.append(new Option(label, `${mode}:${index}`)));
        modelParts.append(group);
      }
    }
    modelParts.value = "all";
    modelPartsControl.hidden = names.length < 2;
    density.max = isCustom ? "150" : "75";
    density.value = String(Math.min(Number(density.value), Number(density.max)));
    displayPart();
    modelName.textContent = name;
    modelName.title = name;
    canvas.setAttribute("aria-label", `${name}粒子模型`);
    customModel = isCustom;
    restoreModel.hidden = !isCustom;
    for (const link of creditLinks) link.hidden = isCustom;
    yawVelocity = pitchVelocity = 0;
    const front = (isCustom ? 0 : 1.51) - yaw;
    targetYaw = yaw + Math.atan2(Math.sin(front), Math.cos(front));
    targetPitch = isCustom ? 0.12 : 0.42;
    targetZoom = Math.log(0.94);
    setInteraction();
  }

  window.loadParticleModel = async (file, name = file?.name?.replace(/\.glb$/i, "") || "自定义模型") => {
    const request = ++modelRequest;
    status.textContent = "正在生成模型粒子…";
    restoreModel.hidden = false;
    try {
      const bytes = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
      if (request !== modelRequest) return false;
      const model = await window.sampleParticleGLB(bytes, 150000, { groupDetails: true });
      if (request !== modelRequest) return false;
      displayModel(model, name, true);
      status.textContent = "";
      return true;
    } catch (error) {
      if (request !== modelRequest) return false;
      status.textContent = error instanceof Error ? error.message : "模型加载失败。";
      restoreModel.hidden = !customModel;
      throw error;
    }
  };

  document.querySelector("#replace-model").addEventListener("click", () => modelFile.click());
  modelFile.addEventListener("change", async () => {
    const [file] = modelFile.files;
    modelFile.value = "";
    if (!file) return;
    try {
      await window.loadParticleModel(file);
    } catch (error) {
      console.warn("GLB 加载失败", error);
    }
  });
  restoreModel.addEventListener("click", () => {
    modelRequest++;
    displayModel(defaultModel, "森林小屋", false);
    status.textContent = "已恢复森林小屋";
  });

  const resize = () => { needsResize = true; };
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener("resize", resize);

  function moveBrush(event, applyImpulse = true) {
    const rect = canvas.getBoundingClientRect();
    const x = 2 * (event.clientX - rect.left) / rect.width - 1;
    const y = 1 - 2 * (event.clientY - rect.top) / rect.height;
    if (hover && applyImpulse) {
      const distance = Math.hypot(event.clientX - hover.clientX, event.clientY - hover.clientY);
      const dt = clamp((event.timeStamp - hover.time) / 1000, 0.004, 0.1);
      const speed = clamp(distance / dt / 620, 0, 1);
      pointerImpulse = Math.max(pointerImpulse, speed);
    } else if (!hover) {
      pointerX = x;
      pointerY = y;
      if (applyImpulse) pointerImpulse = event.pointerType === "touch" ? 0.85 : 0.15;
    }
    hover = { x, y, clientX: event.clientX, clientY: event.clientY, time: event.timeStamp, pointerType: event.pointerType };
  }

  canvas.addEventListener("pointerenter", event => {
    if (!drag && touchBrush === null && event.pointerType !== "touch") moveBrush(event);
  });
  canvas.addEventListener("pointermove", event => {
    if (drag) {
      if (drag.id !== event.pointerId) return;
      const dt = clamp((event.timeStamp - drag.time) / 1000, 0.004, 0.1);
      const yawDelta = (event.clientX - drag.x) * 0.006;
      const nextPitch = clamp(targetPitch + (event.clientY - drag.y) * 0.006, -0.85, 1.05);
      yawVelocity = ease(yawVelocity, clamp(yawDelta / dt, -4, 4), 36, dt);
      pitchVelocity = ease(pitchVelocity, clamp((nextPitch - targetPitch) / dt, -3, 3), 36, dt);
      targetYaw += yawDelta;
      targetPitch = nextPitch;
      drag = { id: drag.id, x: event.clientX, y: event.clientY, time: event.timeStamp };
      if (event.pointerType !== "touch") moveBrush(event, false);
      return;
    }
    if (touchBrush === event.pointerId || (touchBrush === null && event.pointerType !== "touch")) {
      moveBrush(event);
    }
  });
  canvas.addEventListener("pointerdown", event => {
    if (drag || touchBrush !== null || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    yawVelocity = pitchVelocity = 0;
    hover = null;
    pointerImpulse = 0;
    if (lightMode && event.pointerType === "touch") {
      touchBrush = event.pointerId;
      moveBrush(event);
      return;
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
    if (event.pointerType !== "touch") moveBrush(event, false);
  });
  canvas.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    const release = reducedMotion.matches ? 0 : clamp(1 - (event.timeStamp - drag.time) / 90, 0, 1);
    yawVelocity *= release;
    pitchVelocity *= release;
    drag = null;
    if (event.pointerType !== "touch" && canvas.matches(":hover")) moveBrush(event);
  });
  canvas.addEventListener("lostpointercapture", event => {
    if (touchBrush === event.pointerId) {
      touchBrush = null;
      hover = null;
      pointerImpulse = 0;
    }
    if (drag?.id !== event.pointerId) return;
    yawVelocity = pitchVelocity = 0;
    drag = null;
  });
  canvas.addEventListener("pointerleave", () => {
    hover = null;
    pointerImpulse = 0;
  });
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1);
    targetZoom = clamp(targetZoom - clamp(pixels, -135, 135) * 0.00135, Math.log(0.62), Math.log(3));
  }, { passive: false });

  function frame(now) {
    if (needsResize) {
      const cssWidth = Math.max(1, canvas.clientWidth);
      const cssHeight = Math.max(1, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3200000 / (cssWidth * cssHeight)));
      graphics.resize(cssWidth, cssHeight, dpr);
      needsResize = false;
    }
    const dt = lastFrame === undefined ? 0 : clamp((now - lastFrame) / 1000, 0, 0.05);
    lastFrame = now;
    if (!reducedMotion.matches) animationTime += dt;
    const clip = currentModel.animation;
    if (clip) {
      if (playing) clipTime = (clipTime + dt) % clip.duration;
      if (poseDirty || clipTime < lastPose || clipTime - lastPose >= 1 / 30) {
        clip.pose(clipTime, visiblePoints, visibleIndices, pointCount);
        graphics.uploadPositions(visiblePoints.subarray(0, pointCount * 6));
        animationTimeInput.value = clipTime;
        lastPose = clipTime;
        poseDirty = false;
      }
    }

    const interacting = drag || touchBrush !== null;
    autoSpeed = ease(autoSpeed, interacting ? 0 : rotationSpeed, 5, dt);
    if (!interacting) {
      const coast = -Math.expm1(-8 * dt) / 8;
      targetYaw += autoSpeed * dt + yawVelocity * coast;
      targetPitch = clamp(targetPitch + pitchVelocity * coast, -0.85, 1.05);
      yawVelocity *= Math.exp(-8 * dt);
      pitchVelocity *= Math.exp(-8 * dt);
    }
    yaw = ease(yaw, targetYaw, 20, dt);
    pitch = ease(pitch, targetPitch, 20, dt);
    zoom = ease(zoom, targetZoom, 15, dt);
    if (hover) {
      pointerX = ease(pointerX, hover.x, 30, dt);
      pointerY = ease(pointerY, hover.y, 30, dt);
    }
    energy = ease(energy, pointerImpulse, drag ? 22 : pointerImpulse > energy ? 24 : 7, dt);
    pointerImpulse *= Math.exp(-15 * dt);
    const wandVisible = Boolean(
      hover && hover.pointerType !== "touch" && Math.abs(hover.x) <= 1 && Math.abs(hover.y) <= 1
    );
    canvas.toggleAttribute("data-wand", wandVisible);
    graphics.frame({
      count: pointCount, dt, time: animationTime, yaw, pitch, zoom: Math.exp(zoom),
      x: pointerX, y: pointerY, energy: drag ? 0 : energy * (reducedMotion.matches ? 0.35 : 1),
      light: Number(lightMode), range: Number(scatterRange.value) / 100,
      strength: Number(controls.push.value), size: Number(controls.size.value),
      motion: Number(controls.motion.value), palette: Number(controls.palette.value),
      wandVisible, reducedMotion: reducedMotion.matches
    });
    requestAnimationFrame(frame);
  }
  frame(performance.now());
  enableFullscreen();
  window.enableParticleRecording(canvas, message => { status.textContent = message; });
}

run().catch(error => {
  status.textContent = "粒子预览未能启动，请用支持 WebGPU 或 WebGL 2 的浏览器打开。";
  console.error(error);
});
