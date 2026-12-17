// Spaced repetition scheduler modelled on Anki's SM-2 variant.
// Ratings: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy.
const SRS = (() => {
  const MIN = 60 * 1000;
  const DAY = 24 * 60 * MIN;

  const DEFAULTS = {
    learningSteps: [1, 10],      // minutes, for new cards
    relearningSteps: [10],       // minutes, after a lapse
    graduatingDays: 1,
    easyDays: 4,
    startEase: 2.5,
    minEase: 1.3,
    hardMultiplier: 1.2,
    easyBonus: 1.3,
    lapseMultiplier: 0.5,        // new interval after relearning = old * this (min 1 day)
    maxIntervalDays: 365 * 10,
  };

  function newState() {
    return { state: 'new', step: 0, ease: DEFAULTS.startEase, interval: 0, due: 0, reps: 0, lapses: 0, last: 0 };
  }

  function clampEase(e) { return Math.max(DEFAULTS.minEase, Math.round(e * 100) / 100); }

  // Returns a new state object; never mutates the input.
  function schedule(prev, rating, now = Date.now(), opts = DEFAULTS) {
    const s = Object.assign({}, prev || newState());
    s.reps = (s.reps || 0) + 1;
    s.last = now;

    if (s.state === 'new' || s.state === 'learning' || s.state === 'relearning') {
      const steps = s.state === 'relearning' ? opts.relearningSteps : opts.learningSteps;
      if (s.state === 'new') { s.state = 'learning'; s.step = 0; }
      if (rating === 1) {
        s.step = 0;
        s.due = now + steps[0] * MIN;
      } else if (rating === 2) {
        const i = Math.min(s.step, steps.length - 1);
        s.due = now + Math.round(steps[i] * 1.5) * MIN;
      } else if (rating === 3) {
        s.step += 1;
        if (s.step >= steps.length) {
          graduate(s, s.state === 'relearning' ? Math.max(1, Math.round((s.interval || 1) * opts.lapseMultiplier)) : opts.graduatingDays, now, opts);
        } else {
          s.due = now + steps[s.step] * MIN;
        }
      } else {
        graduate(s, s.state === 'relearning' ? Math.max(1, Math.round((s.interval || 1) * opts.lapseMultiplier)) : opts.easyDays, now, opts);
      }
      return s;
    }

    // review card
    if (rating === 1) {
      s.lapses = (s.lapses || 0) + 1;
      s.ease = clampEase(s.ease - 0.2);
      s.state = 'relearning';
      s.step = 0;
      s.due = now + opts.relearningSteps[0] * MIN;
      return s;
    }
    let next;
    if (rating === 2) {
      s.ease = clampEase(s.ease - 0.15);
      next = Math.max(s.interval + 1, s.interval * opts.hardMultiplier);
    } else if (rating === 3) {
      next = Math.max(s.interval + 1, s.interval * s.ease);
    } else {
      s.ease = clampEase(s.ease + 0.15);
      next = Math.max(s.interval + 1, s.interval * s.ease * opts.easyBonus);
    }
    s.interval = Math.min(opts.maxIntervalDays, Math.round(next));
    s.due = now + s.interval * DAY;
    return s;
  }

  function graduate(s, days, now, opts) {
    s.state = 'review';
    s.step = 0;
    s.interval = Math.min(opts.maxIntervalDays, days);
    s.due = now + s.interval * DAY;
  }

  // Human label for the interval a rating would produce, e.g. "<1m", "10m", "4d", "1.2mo".
  function previewLabel(prev, rating, now = Date.now(), opts = DEFAULTS) {
    const s = schedule(prev, rating, now, opts);
    return formatDelta(s.due - now);
  }

  function formatDelta(ms) {
    if (ms < MIN) return '<1m';
    const m = ms / MIN;
    if (m < 60) return Math.round(m) + 'm';
    const h = m / 60;
    if (h < 24) return Math.round(h) + 'h';
    const d = h / 24;
    if (d < 30) return Math.round(d) + 'd';
    const mo = d / 30;
    if (mo < 12) return (Math.round(mo * 10) / 10) + 'mo';
    return (Math.round((d / 365) * 10) / 10) + 'y';
  }

  function isDue(s, now = Date.now()) {
    return s.state !== 'new' && s.due <= now;
  }

  return { DEFAULTS, newState, schedule, previewLabel, formatDelta, isDue, MIN, DAY };
})();
