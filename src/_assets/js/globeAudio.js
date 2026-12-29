// Branded controls over a native <audio>. Until this is defined (no JS, or it fails), CSS shows the native player instead.

const RATES = [1, 1.25, 1.5, 2];

// 75 → "1:15", 3725 → "1:02:05"
const clock = (seconds) => {
  const s = Math.floor(seconds || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};

// 750 → "12 minutes 30 seconds", for screen readers
const spoken = (seconds) => {
  const s = Math.floor(seconds || 0);
  const parts = [[Math.floor(s / 3600), 'hour'], [Math.floor((s % 3600) / 60), 'minute'], [s % 60, 'second']]
    .filter(([n], i) => n || i === 2)
    .map(([n, unit]) => `${n} ${unit}${n === 1 ? '' : 's'}`);
  return parts.join(' ');
};

class GlobeAudio extends HTMLElement {
  connectedCallback() {
    this.audio = this.querySelector('audio');
    this.playButton = this.querySelector('[data-play]');
    this.seek = this.querySelector('[data-seek]');
    this.current = this.querySelector('[data-current]');
    this.duration = this.querySelector('[data-duration]');
    this.rateButton = this.querySelector('[data-rate]');
    this.scrubbing = false;

    const { audio, seek } = this;

    this.playButton.addEventListener('click', () => (audio.paused ? audio.play() : audio.pause()));

    audio.addEventListener('play', () => this.setPlaying(true));
    audio.addEventListener('pause', () => this.setPlaying(false));
    audio.addEventListener('ended', () => this.setPlaying(false));
    audio.addEventListener('loadedmetadata', () => {
      seek.max = Math.floor(audio.duration);
      this.duration.textContent = clock(audio.duration);
      this.showTime(audio.currentTime);
    });
    audio.addEventListener('timeupdate', () => {
      if (!this.scrubbing) this.showTime(audio.currentTime);
    });
    // A failed load hands back to the native player, which shows its own error state
    audio.addEventListener('error', () => this.setAttribute('fallback', ''));

    // Show the position while dragging, but only seek once it's let go
    seek.addEventListener('input', () => {
      this.scrubbing = true;
      this.showTime(Number(seek.value));
    });
    seek.addEventListener('change', () => {
      audio.currentTime = Number(seek.value);
      this.scrubbing = false;
    });

    this.rateButton.addEventListener('click', () => {
      const rate = RATES[(RATES.indexOf(audio.playbackRate) + 1) % RATES.length] ?? 1;
      audio.playbackRate = rate;
      this.rateButton.textContent = `${rate}×`;
      this.rateButton.setAttribute('aria-label', `Playback speed, ${rate} times`);
    });
  }

  setPlaying(playing) {
    this.toggleAttribute('playing', playing);
    this.playButton.setAttribute('aria-label', playing ? 'Pause' : 'Play');

    // Names the recording on phone lock screens and media notifications
    if (playing && 'mediaSession' in navigator && !this.sessionSet) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: this.dataset.title, artist: 'The Globe Church' });
      this.sessionSet = true;
    }
  }

  showTime(seconds) {
    const total = this.audio.duration || Number(this.seek.max) || 0;
    this.seek.value = seconds;
    this.current.textContent = clock(seconds);
    this.seek.style.setProperty('--progress', `${total ? (seconds / total) * 100 : 0}%`);
    this.seek.setAttribute('aria-valuetext', `${spoken(seconds)} of ${spoken(total)}`);
  }
}

customElements.define('globe-audio', GlobeAudio);
