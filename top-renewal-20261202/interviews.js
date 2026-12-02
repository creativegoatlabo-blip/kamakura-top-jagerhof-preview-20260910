(() => {
  const carousel = document.querySelector('.voice-carousel');
  if (!carousel) return;

  const track = carousel.querySelector('.voice-track');
  const articles = [...track.querySelectorAll('.voice-slide')];
  if (articles.length < 2) return;

  function copies() {
    return articles.map(article => {
      const copy = article.cloneNode(true);
      copy.dataset.loopCopy = '';
      copy.setAttribute('aria-hidden', 'true');
      copy.querySelector('a').tabIndex = -1;
      return copy;
    });
  }

  // Neighboring copies let the track cross either end before returning to the middle set.
  track.prepend(...copies());
  track.append(...copies());
  const slides = [...track.children];
  const count = articles.length;
  const controls = carousel.querySelector('.voice-controls');
  const [previous, next] = controls.querySelectorAll('button');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const thumbnailReduction = 32;
  let current = -1;
  let frame = 0;
  let repositionFrame = 0;
  let idleTimer = 0;
  let viewportWidth = 0;
  let edgeBuffer = 1;

  const center = slide => slide.offsetLeft + slide.offsetWidth / 2;
  const originalIndex = index => count + index % count;

  function select(index) {
    if (current === index) return;
    if (current !== -1) articles[current % count].removeAttribute('aria-current');
    current = index;
    articles[index % count].setAttribute('aria-current', 'true');

    slides.forEach((slide, position) => {
      const distance = index - position;
      slide.dataset.position = distance === 0 ? 'current' : distance > 0 ? 'before' : 'after';
      // Pack neighboring thumbnails at the displayed size while keeping fixed scroll targets.
      slide.style.setProperty('--voice-shift', `${(distance - Math.sign(distance)) * thumbnailReduction}%`);
    });
  }

  function closestSlide() {
    const middle = track.scrollLeft + track.clientWidth / 2;
    let closest = 0;
    for (let index = 1; index < slides.length; index++) {
      if (Math.abs(center(slides[index]) - middle) < Math.abs(center(slides[closest]) - middle)) {
        closest = index;
      }
    }
    return closest;
  }

  function reposition(index, left = center(slides[index]) - track.clientWidth / 2) {
    carousel.dataset.repositioning = '';
    select(index);
    track.scrollTo({left, behavior: 'instant'});
    cancelAnimationFrame(repositionFrame);
    repositionFrame = requestAnimationFrame(() => {
      repositionFrame = requestAnimationFrame(() => delete carousel.dataset.repositioning);
    });
  }

  function settle() {
    clearTimeout(idleTimer);
    const index = closestSlide();
    const middle = track.scrollLeft + track.clientWidth / 2;
    if (Math.abs(center(slides[index]) - middle) > 2) return;
    const original = originalIndex(index);
    if (original !== index) reposition(original);
    else select(index);
  }

  function updateFromScroll() {
    frame = 0;
    const index = closestSlide();
    const original = originalIndex(index);
    const remaining = Math.min(index, slides.length - 1 - index);
    if (original !== index && remaining < edgeBuffer) {
      // Keep the same part of each photo visible during an unusually long swipe.
      reposition(original, track.scrollLeft + center(slides[original]) - center(slides[index]));
    } else {
      select(index);
    }
  }

  function move(direction) {
    const index = current + direction;
    if (!slides[index]) return;
    track.scrollTo({
      left: center(slides[index]) - track.clientWidth / 2,
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
  }

  function layout() {
    const width = track.clientWidth;
    if (width === viewportWidth) return;
    viewportWidth = width;
    const slideWidth = slides[0].offsetWidth;
    const smallWidth = slideWidth * (1 - thumbnailReduction / 100);
    const gap = parseFloat(getComputedStyle(track).columnGap);
    edgeBuffer = Math.ceil(Math.max(0, (width - slideWidth) / 2) / (smallWidth + gap));
    reposition(current < 0 ? count : originalIndex(current));
  }

  track.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(updateFromScroll);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(settle, 160);
  }, {passive: true});
  track.addEventListener('scrollend', settle);

  track.addEventListener('keydown', event => {
    if (event.target !== track || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });

  track.addEventListener('focusin', event => {
    const index = articles.indexOf(event.target.closest('.voice-slide'));
    if (index >= 0 && event.target.matches(':focus-visible')) reposition(count + index);
  });

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  new ResizeObserver(layout).observe(track);
  layout();
  carousel.dataset.active = '';
  controls.hidden = false;
})();
