(() => {
  'use strict';

  const opening = document.querySelector('.opening-story');
  const hero = opening?.querySelector('#top');
  const concept = opening?.querySelector('#concept');
  if (!opening || !hero || !concept) return;

  const experience = document.querySelector('.studio-experience');
  const interiorStage = experience?.querySelector('.experience-interior-stage');
  const courses = document.getElementById('course');
  const photos = [...concept.querySelectorAll('[data-concept-depth]')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const smallScreen = matchMedia('(max-width: 767px)');
  let openingVisible = true;
  let interiorVisible = Boolean(interiorStage && courses);
  let framePending = false;

  function smoothProgress(value) {
    const progress = Math.max(0, Math.min(1, value));
    return progress * progress * (3 - 2 * progress);
  }

  function dissolveProgress(section, viewportHeight) {
    const {top} = section.getBoundingClientRect();
    // Finish the dissolve before the first message reaches the reading area.
    return smoothProgress((viewportHeight * 0.88 - top) / (viewportHeight * 0.68));
  }

  function updateOpening(viewportHeight) {
    const progress = dissolveProgress(concept, viewportHeight);
    const copyFade = smoothProgress(progress / 0.78);
    const photoFade = smoothProgress((progress - 0.18) / 0.72);
    opening.style.setProperty('--opening-green', progress.toFixed(4));
    opening.style.setProperty('--opening-copy-opacity', (1 - copyFade).toFixed(4));
    opening.style.setProperty('--opening-copy-y', `${(-copyFade * 28).toFixed(2)}px`);
    opening.style.setProperty('--concept-photo-opacity', photoFade.toFixed(4));
    opening.style.setProperty('--concept-photo-blur', `${((1 - photoFade) * 5).toFixed(2)}px`);

    for (const photo of photos) {
      // Keep the frame in the composition; move only the oversized image within its mask.
      const bounds = photo.getBoundingClientRect();
      const travel = smallScreen.matches ? 0.18 : 0.24 + Number(photo.dataset.conceptDepth) * 0.5;
      const photoProgress = Math.max(0, Math.min(1, (viewportHeight - bounds.top) / (viewportHeight + bounds.height)));
      const offset = (0.5 - photoProgress) * bounds.height * travel;
      photo.style.setProperty('--concept-crop-y', `${offset.toFixed(2)}px`);
    }
  }

  function update() {
    framePending = false;
    if (motion.matches || (!openingVisible && !interiorVisible)) return;
    const viewportHeight = document.documentElement.clientHeight;
    if (openingVisible) updateOpening(viewportHeight);
    if (interiorVisible) {
      const progress = dissolveProgress(courses, viewportHeight);
      experience.style.setProperty('--interior-paper-opacity', progress.toFixed(4));
      courses.style.setProperty('--courses-content-opacity', smoothProgress((progress - .45) / .48).toFixed(4));
    }
  }

  function schedule() {
    if (framePending || motion.matches || (!openingVisible && !interiorVisible)) return;
    framePending = true;
    requestAnimationFrame(update);
  }

  function setMotion() {
    opening.classList.toggle('opening-motion', !motion.matches);
    if (interiorStage && courses) experience.toggleAttribute('data-course-dissolve', !motion.matches);
    if (motion.matches) {
      for (const property of ['--opening-green', '--opening-copy-opacity', '--opening-copy-y', '--concept-photo-opacity', '--concept-photo-blur']) {
        opening.style.removeProperty(property);
      }
      photos.forEach(photo => photo.style.removeProperty('--concept-crop-y'));
      experience?.style.removeProperty('--interior-paper-opacity');
      courses?.style.removeProperty('--courses-content-opacity');
      return;
    }
    update();
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === opening) openingVisible = entry.isIntersecting;
      else {
        interiorVisible = entry.isIntersecting;
        if (!interiorVisible) courses.style.removeProperty('--courses-content-opacity');
      }
    }
    schedule();
  }, { rootMargin: '100px 0px' });
  observer.observe(opening);
  if (interiorStage && courses) observer.observe(interiorStage);

  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  addEventListener('pageshow', schedule);
  motion.addEventListener('change', setMotion);
  smallScreen.addEventListener('change', schedule);
  setMotion();
})();
