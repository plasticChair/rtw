// Runs the RSVP section: a waitlist while orders are closed, an order list when they are open.
// You don't need to touch this file. The switch is in content/shop.md and the prices are in content/flavors.md.
(function () {
  function make(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function money(n) { return '$' + (n % 1 ? n.toFixed(2) : n); }

  function button(label, href, main) {
    var line = make('p', 'button-line'), a = make('a', main ? 'button main' : 'button', label);
    a.href = href;
    if (/^https:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    line.appendChild(a);
    return line;
  }

  function mailto(email, subject, body) {
    return 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body.replace(/\n/g, '\r\n'));
  }

  // Reads the price and order button on each flavor. "$00" counts as no price.
  function readFlavors() {
    return Array.prototype.map.call(document.querySelectorAll('.flavor'), function (card) {
      var price = card.querySelector('.price'), link = card.querySelector('.button[href="#rsvp"]');
      var amount = price && /^\$/.test(price.textContent.trim()) ? parseFloat(price.textContent.replace(/[^\d.]/g, '')) : NaN;
      if (amount === 0) { price.remove(); amount = NaN; }
      return { name: card.querySelector('h3').textContent.trim(), price: amount, link: link, count: 0 };
    });
  }

  function orderList(goods, email, instagram) {
    var form = make('form', 'order'), list = make('ul'), total = make('p', 'order-total'), night = make('input');
    form.noValidate = true;
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    total.setAttribute('aria-live', 'polite');

    function bars() { return goods.reduce(function (n, g) { return n + g.count; }, 0); }
    function sum() { return Math.round(goods.reduce(function (n, g) { return n + g.count * g.price; }, 0) * 100) / 100; }
    function summary() { return bars() + (bars() === 1 ? ' bar, ' : ' bars, ') + money(sum()) + ' before tax'; }
    function show() { total.textContent = bars() ? summary() : 'Add a bar to start.'; }

    function letter() {
      var when = night.value && new Date(night.value + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      return 'Hi Rave Treats! I\'d like:\n\n' +
        goods.filter(function (g) { return g.count; }).map(function (g) { return g.count + ' x ' + g.name; }).join('\n') +
        '\n\n' + summary() + '\n' + (when ? 'For: ' + when + '\n' : '') + '\nMy name: \nMy phone number: \n';
    }

    goods.forEach(function (g) {
      var row = make('li'), step = make('span', 'stepper'), less = make('button', '', '\u2212'), more = make('button', '', '+'), n = make('output', '', '0');
      less.type = more.type = 'button';
      less.setAttribute('aria-label', 'One less ' + g.name);
      more.setAttribute('aria-label', 'One more ' + g.name);
      g.add = function (by) {
        g.count = Math.max(0, Math.min(99, g.count + by));
        n.textContent = g.count;
        less.disabled = !g.count;
        show();
      };
      less.addEventListener('click', function () { g.add(-1); if (!g.count) more.focus(); });
      more.addEventListener('click', function () { g.add(1); });
      g.link.addEventListener('click', function () { g.add(1); });
      [less, n, more].forEach(function (el) { step.appendChild(el); });
      [make('span', 'order-name', g.name), make('span', 'order-price', money(g.price)), step].forEach(function (el) { row.appendChild(el); });
      list.appendChild(row);
      g.add(0);
    });

    var label = make('label', 'order-night', 'What night?'), now = new Date();
    night.type = 'date';
    night.min = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    label.appendChild(night);

    var actions = make('div', 'order-actions'), copy = make('button', email ? 'button' : 'button main', 'Copy order');
    copy.type = 'button';
    copy.addEventListener('click', function () {
      if (!bars()) return show();
      var done = 'Copied. Paste it to us ' + (instagram ? 'on Instagram.' : 'in an email to ' + email + '.');
      (navigator.clipboard ? navigator.clipboard.writeText(letter()) : Promise.reject()).then(function () {
        total.textContent = done;
      }, function () { total.textContent = 'Copying is blocked here. ' + (email ? 'Use the email button instead.' : 'Send us this: ' + summary() + '.'); });
    });
    if (email) {
      var send = make('a', 'button main', 'Email this order');
      send.href = 'mailto:' + email;
      send.addEventListener('click', function (e) {
        if (!bars()) { e.preventDefault(); return show(); }
        send.href = mailto(email, 'Order: ' + bars() + (bars() === 1 ? ' bar' : ' bars'), letter());
      });
      actions.appendChild(send);
    }
    actions.appendChild(copy);
    [list, label, total, actions].forEach(function (el) { form.appendChild(el); });
    return form;
  }

  document.addEventListener('content-ready', function () {
    var set = window.RaveSettings || {}, rsvp = document.getElementById('rsvp');
    var email = /^[^\s@?&]+@[^\s@?&]+\.[a-z]{2,}$/i.test(set.email || '') ? set.email : '';
    var name = (set.instagram || '').replace(/^.*instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '');
    var instagram = /^[\w.]+$/.test(name) ? 'https://instagram.com/' + name : '';

    var flavors = readFlavors();
    var goods = flavors.filter(function (f) { return f.link && f.price > 0; });
    var open = /^open$/i.test(set.orders || '') && goods.length > 0 && !!(email || instagram);
    flavors.forEach(function (f) { if (f.link && !(open && f.price > 0)) f.link.parentNode.remove(); });

    // Keep only the words for "### Open" or "### Closed".
    var keep = true;
    Array.prototype.slice.call(rsvp.children).forEach(function (el) {
      var title = el.tagName === 'H3' && el.textContent.trim().toLowerCase();
      if (title === 'open' || title === 'closed') { keep = (title === 'open') === open; el.remove(); }
      else if (!keep) el.remove();
    });

    rsvp.classList.toggle('open', open);
    if (open) rsvp.appendChild(orderList(goods, email, instagram));
    else if (email) rsvp.appendChild(button('Get on the list', mailto(email, 'Put me on the list', 'Hi Rave Treats! Let me know when orders open.\n\nMy name: \n'), true));
    if (instagram) rsvp.appendChild(button('Find us on Instagram', instagram, !open && !email));
  });
})();
