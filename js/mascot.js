/**
 * Mascot — shows a random Capy sticker as a brief, non-blocking toast after
 * user actions (start, correct/incorrect, finish...). Never intercepts taps.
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

  var el = null, img = null, hideTimer = 0, last = '';

  function ensure() {
    if (el) { return; }
    el = document.createElement('div');
    el.className = 'capy-toast';
    el.setAttribute('aria-hidden', 'true');
    img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    el.appendChild(img);
    document.body.appendChild(el);
  }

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
   * opts.ms: visible duration (default 1800). opts.big: larger sticker.
   * opts.sticky: stay until the user's next interaction.
   * opts.level: streak count for escalating kinds ('correct' / 'wrong').
   */
  function show(kind, opts) {
    opts = opts || {};
    var name = pick(kind, opts.level);
    if (!name) { return; }
    ensure();
    clearTimeout(hideTimer);
    img.src = BASE + name + '.webp';
    el.classList.toggle('big', !!opts.big);
    // Restart the pop-in animation.
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    sticky = !!opts.sticky;
    if (!sticky) { hideTimer = setTimeout(hide, opts.ms || 1800); }
  }

  function hide() {
    clearTimeout(hideTimer);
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
    if (sticky) { hide(); }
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
    } else {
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
  APP.mascot = { show: show, hide: hide, html: html };
})();
