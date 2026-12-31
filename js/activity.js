const measurementId = 'G-BZBW70G2LS';
const preferenceKey = 'causecam:analytics';
const onSite = location.origin === 'https://causecam.github.io';
const disableFlag = 'ga-disable-' + measurementId;
const privateBrowser = navigator.globalPrivacyControl === true;
let choice = readChoice();
let initialized = false;
let current = null;
let lastLocation = '';
let used = false;
function readChoice() {
  if (privateBrowser) return 'off';
  try {
    return localStorage.getItem(preferenceKey);
  } catch {
    return null;
  }
}
function tag() {
  window.dataLayer.push(arguments);
}
function start() {
  window[disableFlag] = false;
  if (initialized) {
    tag('consent', 'update', {
      analytics_storage: 'granted',
    });
    return;
  }
  initialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = tag;
  tag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  tag('js', new Date());
  tag('set', {
    page_location: current.page_location,
    page_title: current.page_title,
  });
  tag('config', measurementId, {
    send_page_view: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: 'none',
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(script);
}
function stop() {
  window[disableFlag] = true;
  if (initialized)
    tag('consent', 'update', {
      analytics_storage: 'denied',
    });
  for (const name of ['_ga', '_ga_' + measurementId.slice(2)]) {
    document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax';
  }
  lastLocation = '';
}

// Only public campaign labels and the experiment number belong in reports.
// A shared configuration may also include coordinates and slider values.
function pageURL(lab) {
  const url = new URL('/', location.origin);
  const query = new URLSearchParams(location.search);
  for (const name of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    const value = query.get(name);
    if (value && /^[\w .-]{1,80}$/.test(value)) url.searchParams.set(name, value);
  }
  url.hash = lab ? 'lab/' + lab.id : 'library';
  return url.href;
}
function send(event, fields = {}) {
  if (!current || !onSite || choice !== 'on') return;
  tag('event', event, {
    send_to: measurementId,
    ...current,
    ...fields,
  });
}
function countPage() {
  if (!current || !onSite || choice !== 'on') return;
  // The config command records the landing page. Only later routes need a page_view.
  if (!initialized) {
    start();
  } else {
    tag('set', {
      page_location: current.page_location,
      page_title: current.page_title,
    });
    send(
      'page_view',
      lastLocation
        ? {
            page_referrer: lastLocation,
          }
        : {}
    );
  }
  lastLocation = current.page_location;
  if (current.experiment_id) send('experiment_view');
}
export function visit(lab) {
  const url = pageURL(lab);
  if (current?.page_location === url) return;
  current = {
    page_location: url,
    page_title: document.title,
  };
  if (lab) {
    current.experiment_id = String(lab.id);
    current.experiment_name = lab.title;
  }
  used = false;
  countPage();
}
export function action(kind, challenge) {
  if (!onSite || choice !== 'on' || !current?.experiment_id) return;
  const fields = {
    action_type: kind,
    mode: challenge ? 'challenge' : 'explore',
  };
  if (!used) send('experiment_use', fields);
  used = true;
  send('experiment_action', fields);
}
function applyPreference(value) {
  if (privateBrowser || !onSite) return;
  const previous = choice;
  choice = value;
  document.querySelector('#analytics-choice')?.remove();
  if (previous === choice) return;
  if (choice === 'on') {
    if (initialized) start();
    countPage();
  } else {
    stop();
  }
}
function choose(value) {
  try {
    localStorage.setItem(preferenceKey, value);
  } catch {
    // The choice still applies for the current tab.
  }
  applyPreference(value);
}
function choiceButtons(close) {
  const controls = document.createElement('div');
  controls.className = 'privacy-actions';
  for (const [value, label] of [
    ['on', 'Allow'],
    ['off', 'Decline'],
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-pressed', String(value === choice));
    button.onclick = () => {
      choose(value);
      close?.();
    };
    controls.append(button);
  }
  return controls;
}
export function privacy(dialog, modal) {
  const status = privateBrowser
    ? 'Analytics is off because Global Privacy Control is on.'
    : 'Analytics is ' + (choice === 'on' && onSite ? 'on.' : 'off.');
  dialog(
    'Privacy',
    'Your completed challenges and privacy choice stay in this browser. GitHub Pages logs IP addresses for security.</p>' +
      '<p>If you allow analytics cookies, Google Analytics measures visits, experiment views and actions such as changing a setting. We disable advertising features. ' +
      '<a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google Privacy Policy</a></p>' +
      '<p><strong>' +
      status +
      '</strong>'
  );
  if (onSite && !privateBrowser) modal.append(choiceButtons(() => modal.close()));
}
export function offerAnalytics(openPrivacy) {
  if (!onSite || privateBrowser) return;
  if (choice !== 'on' && choice !== 'off') {
    const notice = document.createElement('aside');
    notice.id = 'analytics-choice';
    notice.setAttribute('aria-label', 'Analytics cookies');
    notice.innerHTML =
      '<p>Allow Google Analytics cookies to count visits and see which experiments people try? <button type="button">Privacy</button></p>';
    notice.querySelector('button').onclick = openPrivacy;
    notice.append(choiceButtons());
    document.querySelector('main').before(notice);
  }
  window.addEventListener('storage', (event) => {
    if (event.key === preferenceKey || event.key === null) applyPreference(readChoice());
  });
}
