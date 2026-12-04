(() => {
  'use strict';

  const track = document.getElementById('location-track');
  if (!track) return;

  const cards = [...track.querySelectorAll('.location-card')];
  const referencePhoto = cards[0].querySelector('.location-photo');
  const section = track.closest('.locations');
  const scrollArea = track.closest('.locations-scroll');
  const browser = track.closest('.locations-browser');
  const filters = section.querySelector('.location-filters');
  const controls = section.querySelector('.location-controls');
  const previous = controls.querySelector('[data-location-direction="-1"]');
  const next = controls.querySelector('[data-location-direction="1"]');
  const status = section.querySelector('#location-status');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 767px)');
  const header = document.getElementById('header');
  let travel = 0;
  let stickyTop = 0;
  let lastProgress = 0;
  let frame = 0;

  function updateControls() {
    const maxScroll = track.scrollWidth - track.clientWidth;
    controls.hidden = maxScroll <= 1;
    previous.setAttribute('aria-disabled', String(track.scrollLeft <= 1));
    next.setAttribute('aria-disabled', String(track.scrollLeft >= maxScroll - 1));
  }

  function scrollProgress() {
    return Math.max(0, Math.min(travel, stickyTop - scrollArea.getBoundingClientRect().top));
  }

  function rememberProgress(progress) {
    lastProgress = progress;
    // Offset the texture by the same distance as the sticky panel.
    section.style.setProperty('--location-background-y', `${progress}px`);
  }

  function measureScroll() {
    updateControls();
    const maxScroll = track.scrollWidth - track.clientWidth;
    stickyTop = (header?.offsetHeight ?? 0) + 10;
    let photoHeight = null;
    if (!reducedMotion.matches) {
      // Use the full list and controls for sizing, even with a filter selected.
      browser.classList.add('is-measuring-photos');
      const controlsAndCopyHeight = browser.getBoundingClientRect().height - referencePhoto.getBoundingClientRect().height;
      browser.classList.remove('is-measuring-photos');
      const availableHeight = document.documentElement.clientHeight - stickyTop - controlsAndCopyHeight - 10;
      if (!mobile.matches || availableHeight >= 160) {
        photoHeight = Math.max(140, Math.floor(availableHeight));
      }
    }
    travel = photoHeight === null || maxScroll <= 1 ? 0 : maxScroll;
    scrollArea.style.setProperty('--location-travel', `${travel}px`);
    scrollArea.style.setProperty('--location-sticky-top', `${stickyTop}px`);
    scrollArea.classList.toggle('is-scroll-linked', travel > 0);
    if (photoHeight === null) scrollArea.style.removeProperty('--location-photo-max-height');
    else scrollArea.style.setProperty('--location-photo-max-height', `${photoHeight}px`);
    rememberProgress(scrollProgress());
  }

  function syncScroll() {
    frame = 0;
    const progress = scrollProgress();
    if (progress === lastProgress) return;
    // Relative movement keeps native horizontal scrolling and swipes in control.
    track.scrollLeft += progress - lastProgress;
    rememberProgress(progress);
  }

  function scheduleScroll() {
    if (travel && !frame) frame = requestAnimationFrame(syncScroll);
  }

  function snapshotVisiblePhotos() {
    const layer = document.createElement('div');
    layer.className = 'location-photo-fade';
    layer.setAttribute('aria-hidden', 'true');
    const trackBounds = track.getBoundingClientRect();
    for (const photo of track.querySelectorAll('.location-card:not([hidden]) .location-photo')) {
      const { left, right, width, height } = photo.getBoundingClientRect();
      if (right <= trackBounds.left || left >= trackBounds.right) continue;
      const snapshot = photo.cloneNode(false);
      snapshot.style.left = `${left - trackBounds.left}px`;
      snapshot.style.width = `${width}px`;
      snapshot.style.height = `${height}px`;
      for (const image of photo.querySelectorAll('img')) {
        if (!image.naturalWidth) continue;
        const copy = image.cloneNode(false);
        copy.loading = 'eager';
        copy.style.opacity = getComputedStyle(image).opacity;
        snapshot.append(copy);
      }
      if (snapshot.childElementCount) layer.append(snapshot);
    }
    return layer;
  }

  filters.addEventListener('click', event => {
    const button = event.target.closest('[data-location-filter]');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;

    const panelTop = browser.getBoundingClientRect().top;
    track.querySelector('.location-photo-fade')?.remove();
    const outgoingPhotos = reducedMotion.matches || mobile.matches ? null : snapshotVisiblePhotos();
    const area = button.dataset.locationFilter;
    for (const filter of filters.querySelectorAll('button')) {
      filter.setAttribute('aria-pressed', String(filter === button));
    }
    for (const card of cards) {
      card.hidden = area !== 'all' && card.dataset.area !== area;
    }
    track.scrollTo({ left: 0, behavior: 'instant' });
    status.textContent = `${button.firstChild.textContent.trim()}、${cards.filter(card => !card.hidden).length}店舗を表示`;
    measureScroll();
    // If the panel is already leaving its sticky range, include the new travel.
    const targetAreaTop = panelTop < stickyTop - 1 ? panelTop - travel : panelTop;
    const adjustment = scrollArea.getBoundingClientRect().top - targetAreaTop;
    if (Math.abs(adjustment) >= 1) {
      window.scrollBy({ top: adjustment, behavior: 'instant' });
      rememberProgress(scrollProgress());
    }

    if (!outgoingPhotos) return;
    const timing = {duration: 650, easing: 'cubic-bezier(.42, 0, .4, 1)'};
    // Fade the photos in place while the filtered store details update immediately.
    track.append(outgoingPhotos);
    outgoingPhotos.animate({opacity: [1, 0]}, timing).onfinish = () => outgoingPhotos.remove();
    for (const image of track.querySelectorAll('.location-card:not([hidden]) .location-photo img')) {
      image.animate([
        {filter: 'opacity(.8)'},
        {filter: 'opacity(1)', offset: .65},
        {filter: 'opacity(1)'}
      ], timing);
    }
  });

  function scrollOneCard(direction) {
    const first = cards.find(card => !card.hidden);
    const gap = parseFloat(getComputedStyle(track).columnGap);
    track.scrollBy({
      left: direction * (first.getBoundingClientRect().width + gap),
      behavior: reducedMotion.matches ? 'instant' : 'smooth'
    });
  }

  controls.addEventListener('click', event => {
    const button = event.target.closest('[data-location-direction]');
    if (button && button.getAttribute('aria-disabled') !== 'true') {
      scrollOneCard(Number(button.dataset.locationDirection));
    }
  });

  track.addEventListener('keydown', event => {
    if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    scrollOneCard(event.key === 'ArrowRight' ? 1 : -1);
  });

  for (const card of cards) {
    const toggle = card.querySelector('.location-photo-toggle');
    const interior = card.querySelector('.location-photo-interior');
    const exterior = card.querySelector('.location-photo-exterior');
    toggle.addEventListener('click', () => {
      const showInterior = toggle.getAttribute('aria-pressed') !== 'true';
      toggle.setAttribute('aria-pressed', String(showInterior));
      interior.setAttribute('aria-hidden', String(!showInterior));
      exterior.setAttribute('aria-hidden', String(showInterior));
    });
    toggle.hidden = false;
  }

  const photoLoader = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    for (const card of cards) card.querySelector('.location-photo-exterior').loading = 'eager';
    photoLoader.disconnect();
  }, {rootMargin: '400px 0px'});
  photoLoader.observe(section);

  filters.hidden = false;
  track.addEventListener('scroll', updateControls, { passive: true });
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', measureScroll, { passive: true });
  window.addEventListener('pageshow', event => {
    if (event.persisted || track.scrollLeft > 0) return;
    // A reload can restore the page's vertical position before the track's.
    const progress = scrollProgress();
    track.scrollLeft = progress;
    rememberProgress(progress);
  });
  reducedMotion.addEventListener('change', measureScroll);
  new ResizeObserver(measureScroll).observe(browser);
  measureScroll();
})();
