(() => {
  const track = document.getElementById('maker-interviews');
  const controls = document.querySelector('.maker-controls');
  if (!track || !controls) return;
  const [previous, next] = controls.querySelectorAll('button');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function updateControls() {
    const end = track.scrollWidth - track.clientWidth;
    controls.hidden = end < 2;
    previous.disabled = track.scrollLeft < 2;
    next.disabled = track.scrollLeft >= end - 2;
  }

  function move(direction) {
    const gap = parseFloat(getComputedStyle(track).columnGap);
    const step = track.firstElementChild.getBoundingClientRect().width + gap;
    track.scrollBy({left: step * direction, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  track.addEventListener('scroll', updateControls, {passive: true});
  new ResizeObserver(updateControls).observe(track);
  updateControls();
})();
