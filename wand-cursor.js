window.createWandCursor = function createWandCursor(scene, camera) {
  const { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } = ForestThree;
  const tipX = 31, tipY = 29;
  const textureSize = 128;

  function star(ctx, x, y, radius) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const r = i % 2 ? radius * 0.24 : radius;
      const px = x + Math.cos(angle) * r, py = y + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  function texture(draw) {
    const image = document.createElement("canvas");
    image.width = image.height = textureSize;
    draw(image.getContext("2d"));
    const map = new CanvasTexture(image);
    map.colorSpace = SRGBColorSpace;
    return map;
  }

  const wandMap = texture(ctx => {
    const shaft = (color, width) => {
      ctx.beginPath();
      ctx.moveTo(tipX + 4, tipY + 4);
      ctx.lineTo(102, 101);
      ctx.lineCap = "round";
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    shaft("rgba(8, 18, 24, .94)", 14);
    const metal = ctx.createLinearGradient(tipX, tipY, 102, 101);
    metal.addColorStop(0, "#ffffff");
    metal.addColorStop(0.58, "#c2d5d3");
    metal.addColorStop(1, "#6e8b91");
    shaft(metal, 8);
    ctx.fillStyle = "#f7ffff";
    ctx.shadowColor = "#d3fcff";
    ctx.shadowBlur = 17;
    star(ctx, tipX, tipY, 22);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.85;
    star(ctx, 71, 28, 9);
    star(ctx, 22, 66, 7);
  });
  const sparkMap = texture(ctx => {
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#e3fdff";
    ctx.shadowBlur = 25;
    star(ctx, 64, 64, 36);
  });

  function makeSprite(map, order) {
    const sprite = new Sprite(new SpriteMaterial({
      map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false
    }));
    sprite.renderOrder = order;
    sprite.visible = false;
    sprite.frustumCulled = false;
    scene.add(sprite);
    return sprite;
  }

  const wand = makeSprite(wandMap, 102);
  wand.center.set(tipX / textureSize, 1 - tipY / textureSize);
  const sparks = Array.from({ length: 10 }, () => ({ sprite: makeSprite(sparkMap, 101), age: Infinity }));
  const depth = 0.7;
  const lifetime = 0.34;
  let width = 1, height = 1;
  let next = 0, anchorX = 0, anchorY = 0, sinceSpark = 0;
  let wasVisible = false;

  return {
    resize(w, h) { width = w; height = h; },
    update(x, y, visible, energy, light, dt, reducedMotion) {
      const pixel = 2 * depth * Math.tan(camera.fov * Math.PI / 360) / (camera.zoom * height);
      const position = (sprite, px, py, size) => {
        sprite.position.set(px * width / 2 * pixel, py * height / 2 * pixel, camera.position.z - depth);
        sprite.scale.setScalar(size * pixel);
      };
      const color = light ? "#caffee" : "#ffdcae";
      wand.visible = visible;
      if (visible) {
        position(wand, x, y, 43);
        wand.material.color.set(color);
        if (!wasVisible) {
          anchorX = x;
          anchorY = y;
          sinceSpark = 0;
        }
        sinceSpark += dt;
        const distance = Math.hypot((x - anchorX) * width, (y - anchorY) * height) / 2;
        if (!reducedMotion && distance >= 9 && sinceSpark >= 0.028) {
          const spark = sparks[next];
          Object.assign(spark, { x: anchorX, y: anchorY, age: 0, size: 11 + 7 * energy });
          spark.sprite.material.color.set(color);
          spark.sprite.material.rotation = (next % 5) * Math.PI / 10;
          next = (next + 1) % sparks.length;
          anchorX = x;
          anchorY = y;
          sinceSpark = 0;
        }
      }
      wasVisible = visible;
      for (const spark of sparks) {
        spark.age = visible && !reducedMotion ? spark.age + dt : Infinity;
        spark.sprite.visible = spark.age < lifetime;
        if (!spark.sprite.visible) continue;
        const progress = spark.age / lifetime;
        position(spark.sprite, spark.x, spark.y + progress * 13 / height, spark.size * (1 - progress * 0.52));
        spark.sprite.material.opacity = 0.8 * (1 - progress) ** 1.7;
      }
    }
  };
};
