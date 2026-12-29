// Slow crossfade between the home header photos. CSS (homeHeader.css) shows only the first until this runs.
const INTERVAL = 5000;

export const bannerImageCrossFade = () => {
  const banner = document.querySelector('.js-imageBanner');
  const slides = banner ? [...banner.children] : [];

  if (slides.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  let current = 0;
  // After the first photo, start at a random one so the second photo varies between visits
  let next = 1 + Math.floor(Math.random() * (slides.length - 1));

  const advance = async () => {
    const img = slides[next].querySelector('img');

    // Wait for the photo to load, so a half-loaded one never fades in; skip any that fail
    try {
      await img.decode();
    } catch {
      next = (next + 1) % slides.length;
      setTimeout(advance, INTERVAL);
      return;
    }

    if (!document.hidden) {
      // The outgoing photo stays fully visible beneath the incoming one, so the fade never dips to the background
      banner.querySelector('.is-leaving')?.classList.remove('is-leaving');
      slides[current].classList.replace('is-active', 'is-leaving');
      slides[next].classList.add('is-active');

      current = next;
      next = (next + 1) % slides.length;
    }

    setTimeout(advance, INTERVAL);
  };

  // is-rotating reveals the other photos, which starts their downloads, so wait until the page has loaded
  const start = () => {
    banner.classList.add('is-rotating');
    slides[current].classList.add('is-active');
    setTimeout(advance, INTERVAL);
  };

  if (document.readyState === 'complete') {
    start();
  } else {
    addEventListener('load', start, { once: true });
  }
};
