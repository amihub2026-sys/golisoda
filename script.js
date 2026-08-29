(() => {
  const film = document.getElementById('film');
  const cues = [...document.querySelectorAll('.cue')];
  const progressBar = document.getElementById('progressBar');
  const timecode = document.getElementById('timecode');
  const chapter = document.getElementById('chapter');
  const scrollHint = document.getElementById('scrollHint');
  const playState = document.getElementById('playState');
  const replay = document.getElementById('replay');

  let duration = 30.036;
  let targetScroll = window.scrollY;
  let visualScroll = window.scrollY;
  let targetTime = 0;
  let renderedTime = 0;
  let lastTargetTime = 0;
  let lastInputAt = 0;
  let touchY = 0;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);

  film.muted = true;
  film.playsInline = true;
  film.pause();

  film.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(film.duration) && film.duration > 0) duration = film.duration;
    renderedTime = film.currentTime || 0;
  });

  // Wheel controls a virtual cinematic rail. The film can only reach its last frame
  // when the rail reaches its actual bottom, so there is no leftover scrolling after END.
  window.addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = clamp(e.deltaY, -130, 130);
    targetScroll = clamp(targetScroll + d * 2.15, 0, maxScroll());
    lastInputAt = performance.now();
  }, { passive: false });

  window.addEventListener('touchstart', (e) => {
    if (!e.touches[0]) return;
    touchY = e.touches[0].clientY;
    targetScroll = window.scrollY;
    lastInputAt = performance.now();
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (!e.touches[0]) return;
    const y = e.touches[0].clientY;
    const d = touchY - y;
    touchY = y;
    targetScroll = clamp(targetScroll + d * 1.35, 0, maxScroll());
    lastInputAt = performance.now();
  }, { passive: true });

  function updateCopy(progress) {
    cues.forEach(cue => {
      const start = Number(cue.dataset.start);
      const end = Number(cue.dataset.end);
      cue.classList.toggle('active', progress >= start && progress < end);
    });

    if (progress < .333) chapter.textContent = '01 / THE ARRIVAL';
    else if (progress < .666) chapter.textContent = '02 / THE SIP';
    else chapter.textContent = '03 / THE HIT';

    progressBar.style.transform = `scaleX(${progress})`;
    const sec = Math.floor(renderedTime) % 60;
    const frames = Math.floor((renderedTime - Math.floor(renderedTime)) * 24);
    timecode.textContent = `00:${String(sec).padStart(2,'0')}:${String(frames).padStart(2,'0')}`;
    scrollHint.style.opacity = progress > .035 ? '0' : '1';

    if (progress >= .999) {
      playState.textContent = 'END';
      playState.style.opacity = '.32';
    } else if (performance.now() - lastInputAt < 260) {
      playState.textContent = 'PLAYING';
      playState.style.opacity = '.5';
    } else {
      playState.textContent = 'SCROLL TO PLAY';
      playState.style.opacity = progress > .04 ? '.26' : '.52';
    }
  }

  function loop() {
    const max = maxScroll();

    // Smooth the page itself.
    visualScroll += (targetScroll - visualScroll) * 0.13;
    if (Math.abs(targetScroll - visualScroll) < 0.12) visualScroll = targetScroll;
    if (Math.abs(window.scrollY - visualScroll) > 0.15) window.scrollTo(0, visualScroll);

    // Scroll progress is the SINGLE source of truth for movie progress.
    // This guarantees bottom-of-page === final movie frame.
    const progress = clamp(visualScroll / max, 0, 1);
    targetTime = progress * Math.max(0, duration - 0.035);

    // Cinematic damping: move toward the requested frame instead of jumping there.
    // The MP4 is encoded with frequent keyframes specifically for this behavior.
    const distance = targetTime - renderedTime;
    const damping = Math.abs(distance) > 1.2 ? 0.10 : 0.16;
    renderedTime += distance * damping;

    if (Math.abs(targetTime - renderedTime) < 0.008) renderedTime = targetTime;
    renderedTime = clamp(renderedTime, 0, Math.max(0, duration - 0.035));

    if (film.readyState >= 2 && Math.abs(film.currentTime - renderedTime) > 0.012) {
      film.currentTime = renderedTime;
    }

    // Snap both rail and film perfectly to the true end.
    if (progress > .9994) {
      targetScroll = max;
      visualScroll = max;
      renderedTime = Math.max(0, duration - 0.035);
      if (Math.abs(window.scrollY - max) > 0.5) window.scrollTo(0, max);
      if (film.readyState >= 2 && Math.abs(film.currentTime - renderedTime) > 0.01) film.currentTime = renderedTime;
    }

    lastTargetTime = targetTime;
    updateCopy(progress);
    requestAnimationFrame(loop);
  }

  replay.addEventListener('click', () => {
    targetScroll = 0;
    visualScroll = 0;
    targetTime = 0;
    renderedTime = 0;
    film.pause();
    try { film.currentTime = 0.001; } catch (_) {}
    window.scrollTo(0, 0);
    lastInputAt = performance.now();
  });

  window.addEventListener('resize', () => {
    targetScroll = clamp(targetScroll, 0, maxScroll());
    visualScroll = clamp(visualScroll, 0, maxScroll());
  });

  window.addEventListener('load', () => {
    targetScroll = window.scrollY;
    visualScroll = window.scrollY;
    const p = clamp(window.scrollY / maxScroll(), 0, 1);
    renderedTime = p * Math.max(0, duration - 0.035);
    try { film.currentTime = renderedTime || 0.001; } catch (_) {}
  });

  requestAnimationFrame(loop);
})();
