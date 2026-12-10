window.createParticleRenderer = async function createParticleRenderer(canvas, capacity) {
  const {
    Color, DynamicDrawUsage, Fn, Group, If, InstancedBufferAttribute, PerspectiveCamera,
    PointsNodeMaterial, Raycaster, Scene, Sprite, StorageInstancedBufferAttribute, Vector2, Vector3,
    WebGPURenderer, clamp, cos, dot, exp, exp2, float, instanceIndex, instancedArray,
    instancedBufferAttribute, length, max, mix, sRGBTransferEOTF, sin, smoothstep, storage,
    uniform, uv, varying, vec2, vec3, vec4
  } = ForestThree;

  const renderer = new WebGPURenderer({ canvas, alpha: false, antialias: false, forceWebGL: !navigator.gpu });
  await renderer.init();

  const scene = new Scene();
  scene.background = new Color("#050505");
  const focalScale = 2.95;
  const camera = new PerspectiveCamera(2 * Math.atan(1 / focalScale) * 180 / Math.PI, 1, 0.05, 100);
  camera.position.z = 4.4;
  camera.updateMatrixWorld();
  const group = new Group();
  scene.add(group);

  const bufferSize = Math.ceil(capacity / 64) * 64;
  const originAttribute = new StorageInstancedBufferAttribute(bufferSize, 4).setUsage(DynamicDrawUsage);
  const colorAttribute = new InstancedBufferAttribute(new Float32Array(bufferSize * 3), 3);
  const rest = storage(originAttribute, "vec4", bufferSize).toReadOnly();
  const offsets = instancedArray(bufferSize, "vec4");
  const velocity = instancedArray(bufferSize, "vec4");
  const u = {
    reset: uniform(0), dt: uniform(1 / 60), time: uniform(0),
    origin: uniform(new Vector3()), ray: uniform(new Vector3(0, 0, -1)),
    wind: uniform(new Vector3()), energy: uniform(0),
    range: uniform(0.5), strength: uniform(1), light: uniform(1),
    size: uniform(1.15), motion: uniform(0.8), palette: uniform(0)
  };

  const simulation = Fn(() => {
    const p = rest.element(instanceIndex).xyz;
    const state = offsets.element(instanceIndex);
    const speed = velocity.element(instanceIndex);
    If(u.reset.greaterThan(0), () => {
      state.assign(vec4(0));
      speed.assign(vec4(0));
    }).Else(() => {
      const fromRay = p.add(state.xyz.mul(0.32)).sub(u.origin);
      const radial = fromRay.sub(u.ray.mul(dot(fromRay, u.ray)));
      const phase = dot(p, vec3(17.7, 21.9, 15.3));
      const edgeVariation = sin(phase.mul(0.77)).mul(0.13).add(1);
      const radius = mix(u.range.mul(0.46), 0.27, u.light).mul(edgeVariation);
      const distanceSquared = dot(radial, radial);
      const relative = distanceSquared.div(radius.mul(radius));
      const envelope = exp2(relative.mul(-3.4)).mul(float(1).sub(smoothstep(0.85, 1.8, relative)));
      const influence = envelope.mul(u.energy).mul(u.strength);
      const outward = radial.div(distanceSquared.add(0.026).sqrt());
      const gust = vec3(sin(phase.add(u.time.mul(4))), sin(phase.mul(1.7)).mul(0.16), cos(phase.add(u.time.mul(3))));
      const force = outward.mul(4).add(u.wind.mul(4.5)).add(gust.mul(1.8)).add(vec3(0, 14, 0));
      const nextSpeed = speed.xyz.add(force.mul(influence).mul(float(1).sub(u.light)).sub(state.xyz.mul(17)).mul(u.dt))
        .mul(exp(u.dt.mul(-4.2))).toVar();
      const nextOffset = state.xyz.add(nextSpeed.mul(u.dt));
      const light = max(state.w.mul(exp(u.dt.mul(-2.4))), clamp(influence.mul(u.light).mul(1.7), 0, 1));
      speed.assign(vec4(nextSpeed, 0));
      state.assign(vec4(nextOffset, light));
    });
  })().compute(bufferSize).setName("Forest particle spring and light");

  const pointMaterial = new PointsNodeMaterial({ transparent: true, depthWrite: true, sizeAttenuation: false });
  const base = rest.toAttribute().xyz;
  const state = offsets.toAttribute();
  const phase = float(instanceIndex).mul(1.137);
  const floatOffset = vec3(sin(phase.add(u.time)), cos(phase.mul(1.1).add(u.time.mul(1.4))),
    sin(phase.mul(0.7).sub(u.time.mul(0.85)))).mul(u.motion).mul(0.012);
  pointMaterial.positionNode = base.add(state.xyz).add(floatOffset);
  const scatterGlow = clamp(length(state.xyz).mul(1.7), 0, 0.6);
  const glow = state.w;
  const sizeScale = glow.mul(2.4).add(1);
  pointMaterial.sizeNode = u.size.mul(1.6).mul(sizeScale);

  const source = instancedBufferAttribute(colorAttribute);
  const luminance = dot(source, vec3(0.2126, 0.7152, 0.0722));
  const original = source.mul(0.94).add(vec3(0.09, 0.10, 0.085));
  const cyan = vec3(0.28, 0.64, 0.76).mul(luminance.mul(0.74).add(0.62));
  const color = mix(mix(original, cyan, u.palette), vec3(0.73, 0.96, 0.88), scatterGlow.mul(0.6));
  const peak = max(color.r, max(color.g, color.b));
  const exposure = clamp(float(1).div(max(peak, 0.01)), 1, 3.3);
  pointMaterial.colorNode = sRGBTransferEOTF(varying(color.mul(mix(1, exposure, glow))));

  const radius = length(uv().sub(vec2(0.5)));
  const core = float(1).sub(smoothstep(0.29, 0.5, radius.mul(varying(sizeScale))));
  const halo = varying(glow).mul(0.40).mul(exp2(radius.mul(radius).mul(-14)))
    .mul(float(1).sub(smoothstep(0.29, 0.5, radius)));
  pointMaterial.opacityNode = core.mul(0.92).add(halo.mul(float(1).sub(core)));
  pointMaterial.alphaTest = 0.004;

  const particles = new Sprite(pointMaterial);
  particles.count = 0;
  particles.frustumCulled = false;
  group.add(particles);
  const wand = window.createWandCursor(scene, camera);
  const raycaster = new Raycaster();
  const cursor = new Vector2();
  const pointerOrigin = new Vector3();
  const pointerEnd = new Vector3();
  const viewToModel = group.quaternion.clone();
  const lastBrush = new Vector2();
  let needsReset = true;

  function uploadPositions(points) {
    if (!points.length) return;
    const restData = originAttribute.array;
    for (let i = 0, j = 0; i < points.length; i += 6, j += 4) {
      restData[j] = points[i];
      restData[j + 1] = points[i + 1];
      restData[j + 2] = points[i + 2];
    }
    originAttribute.clearUpdateRanges();
    originAttribute.addUpdateRange(0, points.length / 6 * 4);
    originAttribute.needsUpdate = true;
  }

  return {
    backend: renderer.backend.isWebGPUBackend ? "WebGPU" : "WebGL 2",
    setPoints(points) {
      uploadPositions(points);
      const colors = colorAttribute.array;
      for (let i = 0, j = 0; i < points.length; i += 6, j += 3) {
        colors[j] = points[i + 3];
        colors[j + 1] = points[i + 4];
        colors[j + 2] = points[i + 5];
      }
      if (points.length) {
        colorAttribute.clearUpdateRanges();
        colorAttribute.addUpdateRange(0, points.length / 2);
        colorAttribute.needsUpdate = true;
      }
      needsReset = true;
    },
    uploadPositions,
    resize(width, height, pixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      wand.resize(width, height);
    },
    frame({ count, dt, time, yaw, pitch, zoom, x, y, energy, light, range, strength, size, motion, palette,
      wandVisible = false, reducedMotion = false }) {
      camera.zoom = zoom * Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
      group.position.y = 0.14 * camera.position.z / (focalScale * camera.zoom);
      group.rotation.set(pitch, yaw, 0);
      group.updateMatrixWorld();
      cursor.set(x, y);
      raycaster.setFromCamera(cursor, camera);
      pointerOrigin.copy(raycaster.ray.origin);
      pointerEnd.copy(pointerOrigin).add(raycaster.ray.direction);
      group.worldToLocal(pointerOrigin);
      group.worldToLocal(pointerEnd);
      u.origin.value.copy(pointerOrigin);
      u.ray.value.copy(pointerEnd).sub(pointerOrigin).normalize();
      u.wind.value.set(x - lastBrush.x, y - lastBrush.y, 0)
      .multiplyScalar(1 / Math.max(dt * 5, 0.03)).clampLength(0, 1)
      .applyQuaternion(viewToModel.copy(group.quaternion).invert());
      lastBrush.copy(cursor);
      u.dt.value = dt;
      u.time.value = time;
      u.energy.value = energy;
      u.light.value = light;
      u.range.value = range;
      u.strength.value = strength;
      u.size.value = size;
      u.motion.value = motion;
      u.palette.value = palette;
      if (needsReset) {
        u.reset.value = 1;
        renderer.compute(simulation);
        u.reset.value = 0;
        needsReset = false;
      }
      if (count && dt > 0) renderer.compute(simulation);
      particles.count = count;
      wand.update(x, y, wandVisible, energy, light, dt, reducedMotion);
      renderer.render(scene, camera);
    }
  };
};
