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
      ['progress-on-a-streak', 'compliment-fighting', 'compliment-keep-going']
    ],
    wrong: [
      ['correction-oops', 'correction-try-again'],
      ['correction-worried', 'correction-nervous'],
      ['correction-pout', 'correction-hmph'],
      ['correction-sulk', 'correction-oh-no']
    ]
  };

  // Event -> candidate sticker files (without extension).
  var SETS = {
    // Correct answer right after a run of wrong ones.
    comeback: ['correction-you-can-do-it', 'correction-dont-give-up'],
    start: ['start-lets-go', 'start-ready'],
    reveal: ['read-explaining', 'read-reading'],
    showAnswer: ['show-answer', 'show-answer-eureka'],
    next: ['next'],
    back: ['back'],
    skip: ['skip'],
    listening: ['listening'],
    preparing: ['preparing'],
    noSpeech: ['confused'],
    record: ['record'],
    chill: ['chill'],
    idle: ['idle'],
    leftOut: ['left-out'],
    welcomeBack: ['welcome-back'],
    keepPracticing: ['determined'],
    mastered: ['mastered'],
    halfway: ['progress-halfway-there'],
    almost: ['progress-almost-there'],
    finish: ['finish-you-did-it', 'finish-archived-goal', 'finish-youre-doing-great', 'progress-level-up'],
    leave: ['finish-see-you-next-time'],
    // Home "Poke Capy": a random sticker not used anywhere else.
    poke: ['angel', 'blush', 'hugging-a-heart', 'huh', 'kiss', 'love', 'naughty', 'shy',
      'surprised', 'thinking', 'listening'],
    pokeEnough: ['enough-playing'],
    pokeStudy: ['go-study-now']
  };

  // A long correct streak (past the last tier) rotates through the upper
  // tiers without repeats, so long lessons don't show one sticker forever.
  var STREAK_ROTATION = TIERS.correct[2].concat(TIERS.correct[3], TIERS.correct[4]);
  var rotationBag = [];
  function nextFromRotation() {
    if (!rotationBag.length) {
      rotationBag = STREAK_ROTATION.slice();
      for (var i = rotationBag.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = rotationBag[i]; rotationBag[i] = rotationBag[j]; rotationBag[j] = t;
      }
      if (rotationBag[0] === last && rotationBag.length > 1) { rotationBag.push(rotationBag.shift()); }
    }
    return rotationBag.shift();
  }

  var el = null, backdrop = null, blocker = null, last = '';
  var token = 0;          // bumps on every show/hide; stale timers check it
  var playing = false;
  var HOLD_MS = 1000;     // default visible time before fading out
  var POKE_MS = 1600;     // Poke Capy stickers stay a bit longer
  var FADE_MS = 200;
  // Frequent actions get a short sticker so the app doesn't feel slow.
  var QUICK_MS = 400;
  var QUICK_FADE_MS = 100;
  var QUICK = { showAnswer: 1, next: 1, skip: 1, back: 1, reveal: 1, correct: 1, wrong: 1,
    comeback: 1, record: 1, mastered: 1, leftOut: 1, keepPracticing: 1 };

  function ensure() {
    if (el) { return; }
    // Blurs the page behind the sticker so text doesn't clash with it.
    backdrop = document.createElement('div');
    backdrop.className = 'capy-backdrop';
    document.body.appendChild(backdrop);
    el = document.createElement('div');
    el.className = 'capy-toast';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    // Swallows taps while a sticker plays before an action, so the user
    // can't trigger a second action mid-animation.
    blocker = document.createElement('div');
    blocker.className = 'capy-blocker';
    blocker.hidden = true;
    document.body.appendChild(blocker);
  }

  function setVisible(on, instant) {
    [el, backdrop].forEach(function (n) {
      n.classList.toggle('instant', !!instant);
      n.classList.toggle('show', on);
    });
  }

  // ---- Preloading ----------------------------------------------------------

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

  // A brand-new <img> per sticker, inserted only after it has decoded. Reusing
  // one <img> and swapping src lets the browser keep painting the previous
  // picture until the new one is ready (worse after iOS evicts images while
  // the app is in the background).
  function freshImg(name) {
    var im = new Image();
    im.alt = '';
    im.src = BASE + name + '.webp';
    var p = im.decode ? im.decode() : new Promise(function (res) { im.onload = res; im.onerror = res; });
    return p.catch(function () {}).then(function () { return im; });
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
      if (kind === 'correct' && level > tiers.length) {
        last = nextFromRotation();
        return last;
      }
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
   * opts.name: show this exact sticker instead of picking from `kind`.
   */
  function show(kind, opts) {
    opts = opts || {};
    var name = opts.name || pick(kind, opts.level);
    if (!name) { return Promise.resolve(); }
    ensure();
    var my = ++token;
    // Drop whatever is on screen right away (no fade) so it can't linger.
    setVisible(false, true);
    el.textContent = '';
    return freshImg(name).then(function (im) {
      if (my !== token) { return; }
      var quick = !!QUICK[kind] && !opts.ms;
      el.appendChild(im);
      el.classList.toggle('big', !!opts.big);
      [el, backdrop].forEach(function (n) { n.classList.toggle('quick', quick); });
      void el.offsetWidth;
      setVisible(true, false);
      sticky = !!opts.sticky;
      if (sticky) { return; }
      return new Promise(function (resolve) {
        setTimeout(function () {
          if (my === token) { setVisible(false, false); }
          setTimeout(resolve, quick ? QUICK_FADE_MS : FADE_MS);
        }, opts.ms || (quick ? QUICK_MS : HOLD_MS));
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

  /** instant: remove without the fade-out (and drop the picture). */
  function hide(instant) {
    token++;
    sticky = false;
    if (!el) { return; }
    setVisible(false, !!instant);
    if (instant) { el.textContent = ''; }
  }

  // ---- Inactivity: Chill after 90s with no interaction, replaced by Idle
  // 90s after that. Any interaction resets the cycle. ----------------------

  var CHILL_MS = 90 * 1000;
  var IDLE_MS = CHILL_MS + 90 * 1000;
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

  // Going to the background clears whatever is showing, so coming back
  // shows only "Welcome Back".
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearTimeout(chillTimer);
      clearTimeout(idleTimer);
      if (!playing) { hide(true); }
    } else if (!playing) {
      show('welcomeBack', { big: true });
      armInactivity();
    }
  });

  armInactivity();

  // ---- Home "Poke Capy" ------------------------------------------------------
  // Pokes 1-5 show distinct random stickers from SETS.poke, poke 6 says
  // "Go study now", later pokes say "Enough playing". Starting a lesson
  // resets the count (resetPoke).

  var POKE_FREE = 5;
  var pokeCount = 0, pokeBag = [];

  function poke() {
    pokeCount++;
    if (pokeCount > POKE_FREE + 1) { return show('pokeEnough', { big: true, ms: POKE_MS }); }
    if (pokeCount === POKE_FREE + 1) { return show('pokeStudy', { big: true, ms: POKE_MS }); }
    if (pokeCount === 1) {
      pokeBag = SETS.poke.slice();
      for (var i = pokeBag.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = pokeBag[i]; pokeBag[i] = pokeBag[j]; pokeBag[j] = t;
      }
    }
    var name = pokeBag.shift();
    return show(null, { name: name, ms: POKE_MS });
  }

  function resetPoke() { pokeCount = 0; }

  /** Returns an <img> HTML string for inline use (e.g., completion screen). */
  function html(kind, cls) {
    var name = pick(kind);
    return name ? '<img class="' + (cls || 'capy-inline') + '" alt="" src="' + BASE + name + '.webp">' : '';
  }

  function isPlaying() { return playing; }

  window.APP = window.APP || {};
  APP.mascot = { show: show, play: play, hide: hide, html: html, poke: poke, resetPoke: resetPoke, isPlaying: isPlaying };
})();
