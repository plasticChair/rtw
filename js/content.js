// Loads the .md files from the "content" folder and puts them on the page.
// You don't need to touch this file to change the words.
(function () {
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Only normal web links, email, phone and links within the site.
  function safeUrl(url) {
    return /^(https?:|mailto:|tel:|#|\/|\.|[\w-]+(\/|\.|$))/i.test(url) ? url : '#';
  }

  function inline(text) {
    return escapeHtml(text)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (_, alt, url) {
        return '<img src="' + safeUrl(url) + '" alt="' + alt + '" loading="lazy">';
      })
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, label, url) {
        var out = /^https?:/i.test(url) ? ' target="_blank" rel="noopener"' : '';
        return '<a href="' + safeUrl(url) + '"' + out + '>' + label + '</a>';
      })
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  function markdown(src) {
    var text = src.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
    var html = [], para = [], list = null;

    function endPara() {
      if (!para.length) return;
      html.push('<p>' + para.map(function (line, i) {
        var last = i === para.length - 1;
        return inline(line.trim()) + (last ? '' : / {2,}$/.test(line) ? '<br>' : ' ');
      }).join('') + '</p>');
      para = [];
    }
    function endList() {
      if (!list) return;
      html.push('<' + list.tag + '><li>' + list.items.map(inline).join('</li><li>') + '</li></' + list.tag + '>');
      list = null;
    }

    text.split('\n').forEach(function (line) {
      var m;
      if (!line.trim()) { endPara(); endList(); return; }
      if ((m = line.match(/^(#{1,4})\s+(.+?)\s*#*$/))) {
        endPara(); endList();
        html.push('<h' + m[1].length + '>' + inline(m[2]) + '</h' + m[1].length + '>');
      } else if ((m = line.match(/^\s*(?:([-*+])|\d+[.)])\s+(.+)$/))) {
        endPara();
        var tag = m[1] ? 'ul' : 'ol';
        if (list && list.tag !== tag) endList();
        list = list || { tag: tag, items: [] };
        list.items.push(m[2].trim());
      } else if (list) {
        list.items[list.items.length - 1] += ' ' + line.trim();
      } else {
        para.push(line);
      }
    });
    endPara(); endList();
    return html.join('\n');
  }

  // A link alone on its own line becomes a button.
  function makeButtons(root) {
    root.querySelectorAll('p > a:only-child').forEach(function (a) {
      if (a.textContent.trim() === a.parentNode.textContent.trim()) {
        a.className = 'button';
        a.parentNode.className = 'button-line';
      }
    });
  }

  // Group each question with its answer so they stay together in columns.
  function groupQuestions(root) {
    var wrap = document.createElement('div'), item = null;
    wrap.className = 'questions';
    Array.prototype.slice.call(root.children).forEach(function (el) {
      if (el.tagName === 'H3') {
        item = document.createElement('div');
        wrap.appendChild(item);
      }
      if (item) item.appendChild(el);
    });
    if (item) root.appendChild(wrap);
  }

  function notice(message) {
    var p = document.createElement('p');
    p.className = 'notice';
    p.textContent = message;
    document.body.appendChild(p);
  }

  if (location.protocol === 'file:') {
    notice('To preview the site on your computer, double-click preview.bat instead of opening index.html directly.');
    return;
  }

  var failed = [];
  var jobs = Array.prototype.map.call(document.querySelectorAll('[data-content]'), function (el) {
    var file = 'content/' + el.dataset.content + '.md';
    return fetch(file, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (src) {
      var html = markdown(src);
      el.innerHTML = html;
      el.hidden = !html;            // empty file = hidden section
      makeButtons(el);
      if (el.classList.contains('facts')) groupQuestions(el);
    }).catch(function () { failed.push(file); });
  });

  Promise.all(jobs).then(function () {
    if (failed.length) notice('Could not load: ' + failed.join(', '));
    document.documentElement.dataset.content = 'ready';
    document.dispatchEvent(new Event('content-ready'));
    // Content arrives after the page does, so honor links like /#chocolate now.
    var target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  });
})();
