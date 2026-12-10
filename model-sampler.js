/* Samples a Three.js glTF scene once and follows its mesh surfaces while the clip plays. */
(() => {
  const { GLTFLoader, LoadingManager, AnimationMixer, LoopOnce, PropertyBinding, Vector2, Vector3 } = ForestThree;

  function worldVertices(surface, center, scale) {
    const { mesh, vertices } = surface;
    const point = new Vector3();
    for (let i = 0; i < vertices.length; i += 3) {
      mesh.getVertexPosition(i / 3, point).applyMatrix4(mesh.matrixWorld);
      vertices[i] = (point.x - center[0]) * scale;
      vertices[i + 1] = (point.y - center[1]) * scale;
      vertices[i + 2] = (point.z - center[2]) * scale;
    }
  }

  function collectSurfaces(scene) {
    const surfaces = [];
    const cumulative = [];
    let total = 0;
    scene.updateMatrixWorld(true);
    scene.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      const geometry = mesh.geometry;
      const position = geometry.getAttribute("position");
      if (!position) return;
      const vertices = new Float64Array(position.count * 3);
      worldVertices({ mesh, vertices }, [0, 0, 0], 1);
      const indices = geometry.index;
      const length = indices?.count ?? position.count;
      const sections = Array.isArray(mesh.material)
        ? geometry.groups.map(group => ({ ...group, material: mesh.material[group.materialIndex] }))
        : [{ start: 0, count: length, material: mesh.material }];
      for (const section of sections) {
        const material = section.material;
        if (!material?.visible) continue;
        const start = Math.max(geometry.drawRange.start, section.start);
        const end = Math.min(length, section.start + section.count, geometry.drawRange.start + geometry.drawRange.count);
        const triangleCount = Math.max(0, Math.floor((end - start) / 3));
        const triangles = new Uint32Array(triangleCount * 3);
        const weights = new Float64Array(triangleCount);
        let area = 0, count = 0;
        for (let i = start; i + 2 < end; i += 3) {
          const a = indices ? indices.getX(i) : i;
          const b = indices ? indices.getX(i + 1) : i + 1;
          const c = indices ? indices.getX(i + 2) : i + 2;
          if (Math.max(a, b, c) >= position.count) throw new Error("GLB 三角面索引超出范围。");
          const ax = vertices[a*3], ay = vertices[a*3+1], az = vertices[a*3+2];
          const x1 = vertices[b*3]-ax, y1 = vertices[b*3+1]-ay, z1 = vertices[b*3+2]-az;
          const x2 = vertices[c*3]-ax, y2 = vertices[c*3+1]-ay, z2 = vertices[c*3+2]-az;
          const size = Math.hypot(y1*z2-z1*y2, z1*x2-x1*z2, x1*y2-y1*x2);
          if (!(size > 0) || !Number.isFinite(size)) continue;
          triangles[count*3] = a;
          triangles[count*3+1] = b;
          triangles[count*3+2] = c;
          area += size;
          weights[count++] = area;
        }
        if (!count) continue;
        const texture = material.map;
        const channel = texture?.channel || 0;
        texture?.updateMatrix();
        surfaces.push({
          mesh, vertices, triangles, weights, count, area, texture,
          color: material.color?.toArray() ?? [1, 1, 1],
          opacity: material.opacity,
          alphaTest: material.alphaTest,
          transparent: material.transparent,
          group: (material.name || "未命名材质").replace(/\.\d{3}$/, ""),
          uv: texture ? geometry.getAttribute(channel ? `uv${channel}` : "uv") : null,
          colors: geometry.getAttribute("color")
        });
        total += area;
        cumulative.push(total);
      }
    });
    if (!surfaces.length) throw new Error("这个 GLB 没有可采样的三角网格。");
    return { surfaces, cumulative, total };
  }

  function imagePixels(image) {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1024 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  }

  function indexAt(weights, length, target) {
    let first = 0, end = length - 1;
    while (first < end) {
      const mid = (first + end) >>> 1;
      if (target < weights[mid]) end = mid;
      else first = mid + 1;
    }
    return first;
  }

  function createAnimation(clip, scene, surfaces, references, barycentric, center, scale) {
    const mixer = new AnimationMixer(scene);
    const action = mixer.clipAction(clip).setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    const animatedMeshes = [...new Map(surfaces.filter(surface => surface.animated)
      .map(surface => [surface.mesh, surface])).values()];
    const geometry = surfaces.map(surface => surface.animated
      ? { triangles: surface.triangles, vertices: surface.vertices } : null);
    let lastTime = -1;
    return {
      duration: clip.duration,
      pose(time, points, indices, count) {
        if (time !== lastTime) {
          action.paused = false;
          action.enabled = true;
          mixer.setTime(time);
          scene.updateMatrixWorld(true);
          for (const surface of animatedMeshes) worldVertices(surface, center, scale);
          lastTime = time;
        }
        for (let i = 0; i < count; i++) {
          const reference = (indices ? indices[i] : i) * 2;
          const surfaceId = references[reference];
          if (!surfaceId) continue;
          const { triangles, vertices } = geometry[surfaceId - 1];
          const triangle = references[reference + 1];
          const a = triangles[triangle]*3, b = triangles[triangle+1]*3, c = triangles[triangle+2]*3;
          const wb = barycentric[reference], wc = barycentric[reference+1], wa = 1-wb-wc;
          const output = i * 6;
          points[output] = vertices[a]*wa + vertices[b]*wb + vertices[c]*wc;
          points[output+1] = vertices[a+1]*wa + vertices[b+1]*wb + vertices[c+1]*wc;
          points[output+2] = vertices[a+2]*wa + vertices[b+2]*wb + vertices[c+2]*wc;
        }
      }
    };
  }

  const srgbToLinear = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const linearToSrgb = value => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1/2.4) - 0.055;
  const textureLinear = Array.from({ length: 256 }, (_, value) => srgbToLinear(value / 255));

  async function sampleParticleGLB(bytes, pointCount, { groupDetails = false } = {}) {
    if (bytes.byteLength < 20 || new DataView(bytes).getUint32(0, true) !== 0x46546c67) {
      throw new Error("请选择有效的 glTF 2.0 .glb 文件。");
    }
    const manager = new LoadingManager().setURLModifier(url => {
      if (/^(blob|data):/.test(url)) return url;
      throw new Error("请使用贴图和网格数据内嵌的 GLB 文件。");
    });
    const gltf = await new GLTFLoader(manager).parseAsync(bytes, "");
    const { scene } = gltf;
    const { surfaces, cumulative, total } = collectSurfaces(scene);
    const clip = groupDetails ? gltf.animations.find(animation => animation.duration > 0) : null;
    const animatedNodes = new Set(clip?.tracks.map(track =>
      PropertyBinding.findNode(scene, PropertyBinding.parseTrackName(track.name).nodeName)));
    const images = new Map();
    for (const surface of surfaces) {
      for (let node = surface.mesh; clip && node; node = node.parent) {
        if (!animatedNodes.has(node) && !surface.mesh.isSkinnedMesh) continue;
        surface.animated = true;
        break;
      }
      const image = surface.texture?.image;
      if (!image || !surface.uv) continue;
      if (!images.has(image)) images.set(image, imagePixels(image));
      surface.image = images.get(image);
    }
    const uvPoint = new Vector2();
    const points = new Float32Array(pointCount * 6);
    const samplePositions = new Float64Array(pointCount * 3);
    const references = clip ? new Uint32Array(pointCount * 2) : null;
    const barycentric = clip ? new Float32Array(pointCount * 2) : null;
    const groupNames = [...new Set(surfaces.map(surface => surface.group))];
    const groups = new Uint32Array(pointCount);
    const groupIndices = new Map(groupNames.map((name, index) => [name, index]));
    for (const surface of surfaces) surface.groupIndex = groupIndices.get(surface.group);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    let filled = 0;
    let detailIndex = 0, detailTries = 0;
    for (let attempt = 0; filled < pointCount && attempt < pointCount * 24; attempt++) {
      if (!detailTries && groupDetails && Math.random() < 0.25) {
        detailIndex = Math.floor(Math.random() * surfaces.length);
        detailTries = 5;
      }
      const index = detailTries
        ? detailIndex
        : indexAt(cumulative, surfaces.length, Math.random() * total);
      if (detailTries) detailTries--;
      const surface = surfaces[index];
      const triangle = indexAt(surface.weights, surface.count, Math.random() * surface.area) * 3;
      const a = surface.triangles[triangle], b = surface.triangles[triangle+1], c = surface.triangles[triangle+2];
      const root = Math.sqrt(Math.random()), t = Math.random();
      const wa = 1-root, wb = root*(1-t), wc = root*t;
      const interpolate = (attribute, axis) =>
        attribute.getComponent(a, axis)*wa + attribute.getComponent(b, axis)*wb + attribute.getComponent(c, axis)*wc;
      let alpha = surface.opacity * (surface.colors?.itemSize === 4 ? interpolate(surface.colors, 3) : 1);
      const image = surface.image;
      let pixel = 0;
      if (image) {
        uvPoint.set(interpolate(surface.uv, 0), interpolate(surface.uv, 1));
        surface.texture.transformUv(uvPoint);
        const x = Math.min(image.width - 1, Math.max(0, Math.floor(uvPoint.x * image.width)));
        const y = Math.min(image.height - 1, Math.max(0, Math.floor(uvPoint.y * image.height)));
        pixel = (y * image.width + x) * 4;
        alpha *= image.data[pixel+3] / 255;
      }
      if (surface.alphaTest > 0 && alpha < surface.alphaTest) continue;
      if (surface.transparent && Math.random() >= alpha) continue;

      const base = filled * 6;
      groups[filled] = surface.groupIndex;
      if (references && surface.animated) {
        references[filled*2] = index + 1;
        references[filled*2+1] = triangle;
        barycentric[filled*2] = wb;
        barycentric[filled*2+1] = wc;
      }
      for (let axis = 0; axis < 3; axis++) {
        const p = surface.vertices[a*3+axis] * wa + surface.vertices[b*3+axis] * wb + surface.vertices[c*3+axis] * wc;
        samplePositions[filled*3+axis] = p;
        min[axis] = Math.min(min[axis], p);
        max[axis] = Math.max(max[axis], p);
        let color = surface.color[axis] * (surface.colors ? interpolate(surface.colors, axis) : 1);
        if (image) color *= textureLinear[image.data[pixel+axis]];
        points[base+3+axis] = linearToSrgb(Math.min(1, Math.max(0, color)));
      }
      filled++;
      detailTries = 0;
    }
    if (!filled) throw new Error("模型表面没有可见的采样点。");
    const center = min.map((value, axis) => (value + max[axis]) / 2);
    const scale = 2.25 / Math.max(...max.map((value, axis) => value - min[axis]), 1e-10);
    for (let i = 0; i < filled; i++) {
      for (let axis = 0; axis < 3; axis++) {
        points[i*6+axis] = (samplePositions[i*3+axis] - center[axis]) * scale;
      }
    }
    const sampled = points.subarray(0, filled * 6);
    if (!groupDetails) return sampled;
    return {
      points: sampled,
      animation: clip ? createAnimation(clip, scene, surfaces, references, barycentric, center, scale) : null,
      groups: groups.subarray(0, filled),
      groupNames,
      autoCount: Math.min(filled, surfaces.length >= 50 ? 120000 : surfaces.length >= 12 ? 90000 : 60000)
    };
  }

  window.sampleParticleGLB = sampleParticleGLB;
})();
