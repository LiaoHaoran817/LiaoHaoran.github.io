(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const smallScreen = window.innerWidth <= 760;
  const lowPowerDevice = (navigator.hardwareConcurrency || 8) <= 4;

  document.documentElement.classList.toggle("effects-lite", smallScreen || lowPowerDevice);

  const canvas = document.createElement("canvas");
  canvas.className = "warp-field";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const context = canvas.getContext("2d", {
    alpha: true,
    desynchronized: true
  });

  const glowColors = ["#00f5ff", "#ff2bd6", "#fff338", "#ffffff", "#8c7bff"];
  const glowSprites = glowColors.map((color) => {
    const sprite = document.createElement("canvas");
    sprite.width = 32;
    sprite.height = 32;
    const spriteContext = sprite.getContext("2d");
    const gradient = spriteContext.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.18, color);
    gradient.addColorStop(0.45, `${color}55`);
    gradient.addColorStop(1, "transparent");
    spriteContext.fillStyle = gradient;
    spriteContext.fillRect(0, 0, 32, 32);
    return sprite;
  });

  const stars = [];
  const pointer = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5 };
  const starCount = reducedMotion ? 0 : smallScreen || lowPowerDevice ? 52 : 90;
  const targetInterval = smallScreen || lowPowerDevice ? 1000 / 24 : 1000 / 30;

  let width = 0;
  let height = 0;
  let centerX = 0;
  let centerY = 0;
  let maxDepth = 0;
  let animationFrame = 0;
  let lastFrame = 0;
  let resizeTimer = 0;
  let pageVisible = !document.hidden;

  let pointerGlow = null;
  let saberCursor = null;
  const galaxyStage = document.querySelector(".galaxy-stage");
  const homeHero = document.querySelector(".hero.home-hero");
  const pageCinema = document.querySelector(".page-cinema");
  let stageBounds = null;

  if (!coarsePointer && !reducedMotion) {
    pointerGlow = document.createElement("div");
    pointerGlow.className = "pointer-glow";
    pointerGlow.setAttribute("aria-hidden", "true");
    document.body.appendChild(pointerGlow);

    saberCursor = document.createElement("div");
    saberCursor.className = "saber-cursor";
    saberCursor.setAttribute("aria-hidden", "true");
    document.body.appendChild(saberCursor);
  }

  function resetStar(star, initial = false) {
    star.x = (Math.random() * 2 - 1) * width;
    star.y = (Math.random() * 2 - 1) * height;
    star.z = initial ? Math.random() * maxDepth + 1 : maxDepth;
    star.color = Math.floor(Math.random() * glowSprites.length);
    star.size = Math.random() * 1.1 + 0.45;
  }

  function ensureStarCount() {
    while (stars.length < starCount) {
      const star = {};
      resetStar(star, true);
      stars.push(star);
    }

    if (stars.length > starCount) {
      stars.length = starCount;
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    centerX = width / 2;
    centerY = height / 2;
    maxDepth = Math.max(width, height) * 1.15;

    // A glowing star field does not need full native resolution to look sharp.
    const renderScale = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(width * renderScale);
    canvas.height = Math.round(height * renderScale);
    context.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    stageBounds = galaxyStage ? galaxyStage.getBoundingClientRect() : null;

    ensureStarCount();
    stars.forEach((star) => resetStar(star, true));
  }

  function drawFrame(timestamp = 0) {
    if (!pageVisible) {
      return;
    }

    if (timestamp - lastFrame < targetInterval) {
      animationFrame = window.requestAnimationFrame(drawFrame);
      return;
    }

    lastFrame = timestamp;
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = "lighter";

    pointer.x += (pointer.targetX - pointer.x) * 0.055;
    pointer.y += (pointer.targetY - pointer.y) * 0.055;

    const pointerOffsetX = (pointer.x - 0.5) * 52;
    const pointerOffsetY = (pointer.y - 0.5) * 52;
    const focal = Math.min(width, height) * 0.82;

    for (let index = 0; index < stars.length; index += 1) {
      const star = stars[index];
      star.z -= 1.55 + star.size;

      if (star.z <= 1) {
        resetStar(star);
      }

      const currentX = centerX + (star.x / star.z) * focal + pointerOffsetX;
      const currentY = centerY + (star.y / star.z) * focal + pointerOffsetY;
      const tailDepth = star.z + Math.max(2.8, maxDepth * 0.012);
      const previousX = centerX + (star.x / tailDepth) * focal + pointerOffsetX;
      const previousY = centerY + (star.y / tailDepth) * focal + pointerOffsetY;
      const closeness = Math.max(0, 1 - star.z / maxDepth);

      context.globalAlpha = Math.min(0.9, 0.14 + closeness * 0.82);
      context.strokeStyle = glowColors[star.color];
      context.lineWidth = star.size + closeness * 1.5;
      context.beginPath();
      context.moveTo(previousX, previousY);
      context.lineTo(currentX, currentY);
      context.stroke();

      if (closeness > 0.42) {
        const glowSize = 7 + closeness * 9;
        context.globalAlpha = closeness * 0.32;
        context.drawImage(
          glowSprites[star.color],
          currentX - glowSize / 2,
          currentY - glowSize / 2,
          glowSize,
          glowSize
        );
      }
    }

    if (pointerGlow && saberCursor) {
      const pointerX = pointer.x * width;
      const pointerY = pointer.y * height;
      pointerGlow.style.transform = `translate3d(${pointerX}px, ${pointerY}px, 0)`;
      saberCursor.style.transform = `translate3d(${pointerX + 16}px, ${pointerY - 16}px, 0) rotate(-42deg)`;
    }

    context.globalAlpha = 1;
    animationFrame = window.requestAnimationFrame(drawFrame);
  }

  function updatePointer(event) {
    pointer.targetX = event.clientX / Math.max(width, 1);
    pointer.targetY = event.clientY / Math.max(height, 1);

    if (pointerGlow && saberCursor) {
      pointerGlow.style.opacity = "1";
      saberCursor.style.opacity = "1";
    }

    if (!reducedMotion && pageCinema) {
      const pageX = Math.max(-0.5, Math.min(0.5, event.clientX / Math.max(width, 1) - 0.5));
      const pageY = Math.max(-0.5, Math.min(0.5, event.clientY / Math.max(height, 1) - 0.5));
      pageCinema.style.setProperty("--page-pan-x", `${pageX * -15}px`);
      pageCinema.style.setProperty("--page-pan-y", `${pageY * -10}px`);
    }

    if (!reducedMotion && galaxyStage && stageBounds) {
      const localX = Math.max(-0.5, Math.min(0.5, (event.clientX - stageBounds.left) / stageBounds.width - 0.5));
      const localY = Math.max(-0.5, Math.min(0.5, (event.clientY - stageBounds.top) / stageBounds.height - 0.5));
      galaxyStage.style.setProperty("--stage-tilt-y", `${localX * 7}deg`);
      galaxyStage.style.setProperty("--stage-tilt-x", `${-localY * 5}deg`);
      if (homeHero) {
        homeHero.style.setProperty("--cinema-pan-x", `${localX * -16}px`);
        homeHero.style.setProperty("--cinema-pan-y", `${localY * -11}px`);
      }
    }
  }

  function createShockwave(event) {
    if (reducedMotion || coarsePointer) {
      return;
    }

    const shockwave = document.createElement("span");
    shockwave.className = "click-shockwave";
    shockwave.style.left = `${event.clientX}px`;
    shockwave.style.top = `${event.clientY}px`;
    document.body.appendChild(shockwave);
    window.setTimeout(() => shockwave.remove(), 620);
  }

  function stopAnimation() {
    window.cancelAnimationFrame(animationFrame);
  }

  function startAnimation() {
    stopAnimation();
    lastFrame = 0;
    animationFrame = window.requestAnimationFrame(drawFrame);
  }

  window.addEventListener("resize", () => {
    stopAnimation();
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resize();
      startAnimation();
    }, 140);
  }, { passive: true });

  window.addEventListener("pointermove", updatePointer, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => {
    if (pointerGlow && saberCursor) {
      pointerGlow.style.opacity = "0";
      saberCursor.style.opacity = "0";
    }
    if (galaxyStage) {
      galaxyStage.style.setProperty("--stage-tilt-y", "0deg");
      galaxyStage.style.setProperty("--stage-tilt-x", "0deg");
    }
    if (homeHero) {
      homeHero.style.setProperty("--cinema-pan-x", "0px");
      homeHero.style.setProperty("--cinema-pan-y", "0px");
    }
    if (pageCinema) {
      pageCinema.style.setProperty("--page-pan-x", "0px");
      pageCinema.style.setProperty("--page-pan-y", "0px");
    }
  });
  window.addEventListener("pointerdown", createShockwave, { passive: true });

  document.addEventListener("visibilitychange", () => {
    pageVisible = !document.hidden;
    if (pageVisible) {
      startAnimation();
    } else {
      stopAnimation();
    }
  });

  resize();
  startAnimation();
})();
