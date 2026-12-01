/**
 * Mascot — shows a random Capy sticker in the centre of the screen after
 * user actions (start, correct/incorrect, finish...). play() shows it before
 * a screen change; show() is a non-blocking reaction.
 */
(function () {
  var BASE = 'img/capy/';

  // Escalating sets: index = streak - 1 (the last tier repeats for longer
  // streaks). Ordered from mild to strongest emotion.
  var TIERS = {
    correct: [
      ['compliment-good-job', 'compliment-cool', 'hehe'],
      ['compliment-great', 'compliment-well-done'],
      ['compliment-cool-bro', 'compliment-go-go'],
      ['compliment-excellent', 'compliment-amazing-work'],
      ['progress-on-a-streak']
    ],
    wrong: [
      ['correction-oops', 'correction-try-again'],
      ['correction-worried', 'correction-nervous'],
      ['correction-pout', 'correction-hmph'],
      ['correction-sulk', 'correction-oh-no'],
      ['correction-you-can-do-it', 'correction-dont-give-up']
    ]
  };

  // Event -> candidate sticker files (without extension).
  var SETS = {
    start: ['start-lets-go', 'start-ready', 'determined'],
    reveal: ['read-explaining', 'read-reading'],
    showAnswer: ['show-answer', 'show-answer-eureka'],
    next: ['next'],
    back: ['back'],
    skip: ['skip'],
    listening: ['listening'],
    noSpeech: ['confused'],
    record: ['record'],
    chill: ['chill'],
    idle: ['idle'],
    leftOut: ['left-out'],
    keepPracticing: ['determined'],
    mastered: ['mastered'],
    halfway: ['progress-halfway-there'],
    almost: ['progress-almost-there'],
    finish: ['finish-you-did-it', 'finish-archived-goal', 'finish-youre-doing-great'],
    leave: ['finish-see-you-next-time']
  };

  var el = null, img = null, blocker = null, last = '';
  var token = 0;          // bumps on every show/hide; stale timers check it
  var playing = false;
  var HOLD_MS = 1600;     // visible time (+ pop-in/fade ≈ 2s total)
  var FADE_MS = 200;

  function ensure() {
    if (el) { return; }
    el = document.createElement('div');
    el.className = 'capy-toast';
    el.setAttribute('aria-hidden', 'true');
    img = document.createElement('img');
    img.alt = '';
    el.appendChild(img);
    document.body.appendChild(el);
    // Swallows taps while a sticker plays before an action, so the user
    // can't trigger a second action mid-animation.
    blocker = document.createElement('div');
    blocker.className = 'capy-blocker';
    blocker.hidden = true;
    document.body.appendChild(blocker);
  }

  // ---- Preloading: a sticker is only displayed once its image is decoded,
  // so the previous sticker never flashes while the new one downloads. -------

  var cache = {};
  function load(name) {
    if (!cache[name]) {
      var im = new Image();
      im.src = BASE + name + '.webp';
      var p = im.decode ? im.decode() : new Promise(function (res, rej) { im.onload = res; im.onerror = rej; });
      cache[name] = p.catch(function () {});
    }
    return cache[name];
  }

  function allNames() {
    var names = [];
    Object.keys(SETS).forEach(function (k) { names = names.concat(SETS[k]); });
    Object.keys(TIERS).forEach(function (k) { TIERS[k].forEach(function (t) { names = names.concat(t); }); });
    return names;
  }

  window.addEventListener('load', function () {
    setTimeout(function () { allNames().forEach(load); }, 300);
  });

  function pick(kind, level) {
    var list = SETS[kind];
    if (TIERS[kind]) {
      var tiers = TIERS[kind];
      list = tiers[Math.min(Math.max((level || 1) - 1, 0), tiers.length - 1)];
    }
    if (!list) { return null; }
    var name;
    do { name = list[Math.floor(Math.random() * list.length)]; }
    while (name === last && list.length > 1);
    last = name;
    return name;
  }

  /**
   * Shows a sticker in the centre of the screen. Returns a Promise that
   * resolves once it has faded out (immediately for sticky ones).
   * opts.ms: visible duration. opts.big: larger sticker.
   * opts.sticky: stay until the user's next interaction.
   * opts.level: streak count for escalating kinds ('correct' / 'wrong').
   */
  function show(kind, opts) {
    opts = opts || {};
    var name = pick(kind, opts.level);
    if (!name) { return Promise.resolve(); }
    ensure();
    var my = ++token;
    // Drop whatever is on screen right away (no fade) so it can't linger.
    el.classList.add('instant');
    el.classList.remove('show');
    return load(name).then(function () {
      if (my !== token) { return; }
      img.src = BASE + name + '.webp';
      el.classList.toggle('big', !!opts.big);
      void el.offsetWidth;
      el.classList.remove('instant');
      el.classList.add('show');
      sticky = !!opts.sticky;
      if (sticky) { return; }
      return new Promise(function (resolve) {
        setTimeout(function () {
          if (my === token) { el.classList.remove('show'); }
          setTimeout(resolve, FADE_MS);
        }, opts.ms || HOLD_MS);
      });
    });
  }

  /**
   * Show a sticker on the current screen, then resolve after it disappears —
   * callers run their action (screen change) in .then(). Taps are blocked
   * meanwhile; a second play() while one is running is ignored.
   */
  function play(kind, opts) {
    if (playing) { return new Promise(function () {}); }
    playing = true;
    ensure();
    blocker.hidden = false;
    function done() { playing = false; blocker.hidden = true; }
    return show(kind, opts).then(done, done);
  }

  function hide() {
    token++;
    sticky = false;
    if (el) { el.classList.remove('show'); }
  }

  // ---- Inactivity (Chill after 3 min, Idle after 5 min) & leaving the app --

  var CHILL_MS = 3 * 60 * 1000;
  var IDLE_MS = 5 * 60 * 1000;
  var sticky = false, chillTimer = 0, idleTimer = 0;

  function armInactivity() {
    clearTimeout(chillTimer);
    clearTimeout(idleTimer);
    if (document.hidden) { return; }
    chillTimer = setTimeout(function () { show('chill', { sticky: true, big: true }); }, CHILL_MS);
    idleTimer = setTimeout(function () { show('idle', { sticky: true, big: true }); }, IDLE_MS);
  }

  function onActivity() {
    if (sticky && !playing) { hide(); }
    armInactivity();
  }

  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) {
    window.addEventListener(ev, onActivity, { passive: true, capture: true });
  });

  // Nothing can be drawn while the page is hidden, so greet the user with
  // "Left Out" when they come back from another app / tab.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearTimeout(chillTimer);
      clearTimeout(idleTimer);
    } else if (!playing) {
      show('leftOut', { ms: 2500, big: true });
      armInactivity();
    }
  });

  armInactivity();

  /** Returns an <img> HTML string for inline use (e.g., completion screen). */
  function html(kind, cls) {
    var name = pick(kind);
    return name ? '<img class="' + (cls || 'capy-inline') + '" alt="" src="' + BASE + name + '.webp">' : '';
  }

  window.APP = window.APP || {};
  APP.mascot = { show: show, play: play, hide: hide, html: html };
})();
