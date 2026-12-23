(function () {
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var stack = [];
  var chain = Promise.resolve();
  var pageUrl = normalize(window.location.href);
  var pageTitle = document.title;
  var lockedScroll = 0;
  var MOTION_MS = 400;

  function enqueue(task) {
    var next = chain.then(task, task);
    chain = next.catch(function () {});
    return next;
  }

  function normalize(url) {
    var parsed = new URL(url, window.location.href);
    parsed.hash = "";
    if (parsed.pathname.endsWith("/")) parsed.pathname += "index.html";
    return parsed.href;
  }

  function isPlainClick(event) {
    return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }

  function prefersReduced() {
    return reduceMotion.matches;
  }

  function topEntry() {
    return stack.length ? stack[stack.length - 1] : null;
  }

  function underlyingRoot() {
    return document.querySelector("body > .page, body.detail-page > .detail");
  }

  function setPageInert(on) {
    var root = underlyingRoot();
    if (root) {
      if (on) root.setAttribute("inert", "");
      else root.removeAttribute("inert");
    }
    var skip = document.querySelector(".skip-link");
    if (skip) {
      if (on) skip.setAttribute("inert", "");
      else skip.removeAttribute("inert");
    }
    if (on) {
      if (document.body.classList.contains("is-locked")) return;
      lockedScroll = window.scrollY || window.pageYOffset || 0;
      document.body.classList.add("is-locked");
      document.body.style.position = "fixed";
      document.body.style.top = -lockedScroll + "px";
      document.body.style.left = "0";
      document.body.style.right = "0";
      document.body.style.width = "100%";
    } else {
      document.body.classList.remove("is-locked");
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.right = "";
      document.body.style.width = "";
      window.scrollTo(0, lockedScroll);
    }
  }

  function focusables(root) {
    return Array.prototype.slice.call(
      root.querySelectorAll('a[href], button, [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) {
      return !el.hasAttribute("inert") && !el.closest("[inert]") && el.getClientRects().length > 0;
    });
  }

  function focusBack(root) {
    var back = root.querySelector(".back");
    if (back) back.focus();
    else {
      var heading = root.querySelector("h1");
      if (heading) heading.focus();
    }
  }

  function wait(ms) {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, ms);
    });
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(resolve);
      });
    });
  }

  function clipFromRect(rect) {
    var top = Math.max(0, rect.top);
    var left = Math.max(0, rect.left);
    var right = Math.max(0, window.innerWidth - rect.right);
    var bottom = Math.max(0, window.innerHeight - rect.bottom);
    return "inset(" + top + "px " + right + "px " + bottom + "px " + left + "px)";
  }

  async function fetchDetail(url) {
    var response = await fetch(url, { credentials: "same-origin" });
    if (!response.ok) throw new Error("Could not load " + url);
    var html = await response.text();
    var doc = new DOMParser().parseFromString(html, "text/html");
    var detail = doc.querySelector(".detail");
    if (!detail) throw new Error("No details in " + url);
    return { detail: detail, title: doc.title || pageTitle };
  }

  function findLink(url) {
    var target = normalize(url);
    var scopes = [];
    var entry = topEntry();
    if (entry) scopes.push(entry.layer);
    if (stack.length > 1) scopes.push(stack[stack.length - 2].layer);
    var root = underlyingRoot();
    if (root) scopes.push(root);
    for (var s = 0; s < scopes.length; s++) {
      var links = scopes[s].querySelectorAll("a[data-expand]");
      for (var i = 0; i < links.length; i++) {
        if (normalize(links[i].href) === target) return links[i];
      }
    }
    return null;
  }

  function syncInert() {
    setPageInert(stack.length > 0);
    for (var i = 0; i < stack.length; i++) {
      if (i === stack.length - 1) stack[i].layer.removeAttribute("inert");
      else stack[i].layer.setAttribute("inert", "");
    }
  }

  function copyType(from, to) {
    var cs = getComputedStyle(from);
    to.style.fontFamily = cs.fontFamily;
    to.style.fontWeight = cs.fontWeight;
    to.style.fontSize = cs.fontSize;
    to.style.lineHeight = cs.lineHeight;
    to.style.letterSpacing = cs.letterSpacing;
    to.style.color = to.classList.contains("motion-title") ? "var(--ink)" : cs.color;
    to.style.fontStyle = cs.fontStyle;
    to.style.paddingTop = cs.paddingTop;
  }

  function fadeStage(source, on) {
    document.querySelectorAll(".is-expand-source").forEach(function (el) {
      el.classList.remove("is-expand-source");
    });
    document.body.classList.remove("is-stage-fading");
    document.querySelectorAll(".expand.is-stage-fading").forEach(function (el) {
      el.classList.remove("is-stage-fading");
    });
    if (!on) return;
    if (source) source.classList.add("is-expand-source");
    var stage = topEntry();
    if (stage) stage.layer.classList.add("is-stage-fading");
    else document.body.classList.add("is-stage-fading");
  }

  function placeFixed(el, rect) {
    el.style.left = rect.left + "px";
    el.style.top = rect.top + "px";
    el.style.width = rect.width + "px";
    el.style.height = rect.height + "px";
  }

  function placeTitle(el, rect) {
    el.style.left = rect.left + "px";
    el.style.top = rect.top + "px";
    el.style.width = rect.width + "px";
    el.style.height = "auto";
  }

  function textRect(el) {
    var range = document.createRange();
    range.selectNodeContents(el);
    var rect = range.getBoundingClientRect();
    if (!rect.width || !rect.height) return el.getBoundingClientRect();
    return rect;
  }

  function flyTitle(title, dest) {
    // The row name sits in a wide grid cell. Fly to the words themselves,
    // otherwise the closing title stretches across the picture.
    var rect = dest.classList.contains("link-name") ? textRect(dest) : dest.getBoundingClientRect();
    var cs = getComputedStyle(dest);
    title.classList.add("is-flying");
    title.style.left = rect.left + "px";
    title.style.top = rect.top + "px";
    title.style.width = rect.width + "px";
    title.style.fontSize = cs.fontSize;
    title.style.lineHeight = cs.lineHeight;
    title.style.letterSpacing = cs.letterSpacing;
    title.style.fontWeight = cs.fontWeight;
  }

  function rowNumber(source) {
    var parent = source.parentElement;
    var links = parent ? parent.querySelectorAll(":scope > a.link") : [];
    var n = Array.prototype.indexOf.call(links, source) + 1;
    return String(n).padStart(2, "0");
  }

  function makeMotion(source, titleFrom) {
    var layer = document.createElement("div");
    layer.className = "motion-layer";
    layer.setAttribute("aria-hidden", "true");

    var name = source.querySelector(".link-name");
    var index = source.querySelector(".link-index");
    var desc = source.querySelector(".link-desc");
    var go = source.querySelector(".link-go");
    var titleSource = titleFrom || name;

    function bit(className, text, from) {
      var el = document.createElement("div");
      el.className = "motion-bit " + className;
      el.textContent = text;
      copyType(from, el);
      placeFixed(el, from.getBoundingClientRect());
      layer.appendChild(el);
      return el;
    }

    var bits = [];
    if (index) bits.push(bit("link-index", rowNumber(source), index));
    if (desc) bits.push(bit("link-desc", desc.textContent, desc));
    if (go) bits.push(bit("link-go", go.textContent, go));

    var title = document.createElement("div");
    title.className = "motion-title";
    title.textContent = titleSource ? titleSource.textContent : "";
    if (titleSource) {
      copyType(titleSource, title);
      placeTitle(title, titleSource.getBoundingClientRect());
    }
    layer.appendChild(title);

    return { layer: layer, title: title, bits: bits, name: name };
  }

  function setBitsOpacity(bits, value) {
    for (var i = 0; i < bits.length; i++) bits[i].style.opacity = String(value);
  }

  function clearMotion(entry) {
    if (entry.motion && entry.motion.layer.parentNode) entry.motion.layer.remove();
    entry.motion = null;
    entry.layer.classList.remove("is-motion", "is-animating", "is-revealing", "is-settling", "is-closing");
    entry.layer.style.clipPath = "";
  }

  async function showDetail(url, source, options) {
    var animate = options && options.animate && !prefersReduced() && source;
    var push = !options || options.push !== false;
    var loaded = await fetchDetail(url);
    var previous = topEntry();

    if (animate && stack.length === 0) syncInertPrepare();

    var layer = document.createElement("div");
    layer.className = "expand";
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-modal", "true");
    layer.style.zIndex = String(30 + stack.length);

    var imported = document.importNode(loaded.detail, true);
    layer.appendChild(imported);

    var heading = imported.querySelector("h1");
    if (heading) {
      heading.id = "detail-title-" + stack.length;
      layer.setAttribute("aria-labelledby", heading.id);
    }

    var motion = null;
    if (animate) {
      layer.classList.add("is-motion", "is-animating");
      layer.style.clipPath = clipFromRect(source.getBoundingClientRect());
    }

    document.body.appendChild(layer);

    if (animate) {
      motion = makeMotion(source);
      document.body.appendChild(motion.layer);
      fadeStage(source, true);
    }

    var entry = {
      layer: layer,
      url: normalize(url),
      opener: source || (previous && previous.opener) || null,
      title: loaded.title,
      motion: motion
    };
    stack.push(entry);
    syncInert();
    document.title = loaded.title;

    if (push) history.pushState({ vg: true }, "", url);

    focusBack(layer);

    if (animate) {
      await nextFrame();
      layer.style.clipPath = "inset(0px 0px 0px 0px)";
      layer.classList.add("is-revealing");
      flyTitle(motion.title, heading);
      setBitsOpacity(motion.bits, 0);
      await wait(380);
      layer.classList.add("is-settling");
      motion.title.style.opacity = "0";
      await wait(110);
      clearMotion(entry);
    }

    layer.classList.add("is-ready");
    focusBack(layer);
  }

  function syncInertPrepare() {
    // Lock scroll before measuring the row, so the title starts from its real place.
    if (!document.body.classList.contains("is-locked")) setPageInert(true);
  }

  async function hideTop(animate) {
    var entry = stack[stack.length - 1];
    if (!entry) return;
    var layer = entry.layer;
    var target = entry.opener;
    var rect = target && document.contains(target) ? target.getBoundingClientRect() : null;
    var motionOn = animate && !prefersReduced() && rect;
    var heading = layer.querySelector("h1");

    if (motionOn && heading) {
      var motion = makeMotion(target, heading);
      motion.title.style.opacity = "0";
      setBitsOpacity(motion.bits, 0);
      document.body.appendChild(motion.layer);
      entry.motion = motion;

      layer.classList.remove("is-ready");
      layer.classList.add("is-motion", "is-revealing", "is-settling", "is-animating");
      layer.style.clipPath = "inset(0px 0px 0px 0px)";
      await nextFrame();

      layer.classList.remove("is-settling");
      // Clear the copy before the title travels back through it.
      layer.classList.add("is-closing");
      layer.classList.remove("is-revealing");
      motion.title.style.opacity = "1";
      await wait(90);

      // Shrink while the picture is still fading, so the panel is not empty.
      layer.style.clipPath = clipFromRect(rect);
      flyTitle(motion.title, motion.name);
      // Bring the page behind back while the panel is still shrinking.
      await wait(120);
      fadeStage(null, false);
      await wait(180);
      setBitsOpacity(motion.bits, 1);
      await wait(140);
      clearMotion(entry);
    } else {
      fadeStage(null, false);
    }

    stack.pop();
    layer.remove();
    syncInert();

    var previous = topEntry();
    if (previous) document.title = previous.title;
    else document.title = pageTitle;

    if (target && document.contains(target)) target.focus();
  }

  function parentUrl() {
    var detail = document.querySelector("body.detail-page > .detail");
    var parent = detail && detail.getAttribute("data-parent");
    return parent ? new URL(parent, window.location.href).href : new URL("index.html", window.location.href).href;
  }

  function openFromLink(link) {
    enqueue(async function () {
      try {
        await showDetail(link.href, link, { animate: true, push: true });
      } catch (err) {
        window.location.href = link.href;
      }
    });
  }

  function closeCurrent() {
    if (history.state && history.state.vg) {
      history.back();
      return;
    }
    enqueue(async function () {
      if (stack.length) {
        await hideTop(true);
        return;
      }
      if (document.body.classList.contains("detail-page")) {
        window.location.href = parentUrl();
      }
    });
  }

  document.addEventListener("click", function (event) {
    var link = event.target.closest("a");
    if (!link || !isPlainClick(event)) return;

    if (link.classList.contains("back") && stack.length) {
      event.preventDefault();
      closeCurrent();
      return;
    }

    if (!link.hasAttribute("data-expand")) return;
    var url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    event.preventDefault();
    openFromLink(link);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      if (stack.length || document.body.classList.contains("detail-page")) {
        event.preventDefault();
        closeCurrent();
      }
      return;
    }

    if (event.key !== "Tab" || !stack.length) return;
    var layer = topEntry().layer;
    var items = focusables(layer);
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!layer.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  });

  window.addEventListener("popstate", function () {
    var here = normalize(window.location.href);
    enqueue(async function () {
      try {
        if (here === pageUrl) {
          while (stack.length) await hideTop(stack.length === 1);
        } else {
          var index = -1;
          for (var i = 0; i < stack.length; i++) {
            if (stack[i].url === here) index = i;
          }
          if (index >= 0) {
            while (stack.length - 1 > index) await hideTop(stack.length - 1 === index + 1);
          } else {
            var source = findLink(here);
            await showDetail(here, source, { animate: false, push: false });
          }
        }
      } catch (err) {
        window.location.reload();
      }
    });
  });
})();
