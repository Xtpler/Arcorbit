export const PREVIEW_RUNTIME_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:"

/** Neutralizes blocking dialogs before any generated script executes. */
export const PREVIEW_DIALOG_NEUTRALIZER =
  'window.alert=window.confirm=window.prompt=function(){return false};' +
  'window.__arcorbitToast=function(m){var d=document.createElement("div");' +
  'd.textContent=String(m==null?"":m).slice(0,240);' +
  'd.setAttribute("role","status");' +
  'd.style.cssText="position:fixed;inset-block-end:1rem;inset-inline:1rem;z-index:2147483647;' +
  'max-width:28rem;margin-inline:auto;padding:0.75rem 1rem;border-radius:0.625rem;' +
  'background:#10131d;color:#e8eaf2;border:1px solid #2b3045;font:500 0.875rem/1.4 system-ui,sans-serif;' +
  'box-shadow:0 12px 32px rgba(0,0,0,0.45);pointer-events:none";' +
  'document.body.appendChild(d);setTimeout(function(){if(d.parentNode)d.parentNode.removeChild(d)},3200);' +
  'return false};'

const NEUTRALIZER_LITERAL = JSON.stringify(PREVIEW_DIALOG_NEUTRALIZER)

export const PREVIEW_RUNTIME_HTML = `<!doctype html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="${PREVIEW_RUNTIME_CSP}">
  <meta name="referrer" content="no-referrer">
  <title>Arcorbit preview runtime</title>
  <script>
    (function () {
      'use strict';
      var requestId = null;
      var failed = false;
      var loaded = false;
      var styleEl = null;
      var appScript = null;
      var dialogNeutralizer = ${NEUTRALIZER_LITERAL};

      document.addEventListener('submit', function (event) {
        event.preventDefault();
      }, true);

      document.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target.tagName && target.tagName.toUpperCase() !== 'A') {
          target = target.parentElement;
        }
        if (!target) return;
        var href = target.getAttribute('href') || '';
        if (href && href.charAt(0) !== '#') event.preventDefault();
      }, true);

      function post(type, extra) {
        if (window.parent === window) return;
        var message = { type: type, requestId: requestId };
        if (extra) {
          for (var key in extra) {
            if (Object.prototype.hasOwnProperty.call(extra, key)) message[key] = extra[key];
          }
        }
        try { window.parent.postMessage(message, '*'); } catch (error) {}
      }

      function safeMessage(value) {
        return String(value == null ? '' : value).replace(/\\s+/g, ' ').slice(0, 300);
      }

      function createMemoryStorage() {
        var data = {};
        return {
          getItem: function (key) {
            key = String(key);
            return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
          },
          setItem: function (key, value) { data[String(key)] = String(value); },
          removeItem: function (key) { delete data[String(key)]; },
          clear: function () { data = {}; },
          key: function (index) {
            var keys = Object.keys(data);
            return index >= 0 && index < keys.length ? keys[index] : null;
          },
          get length() { return Object.keys(data).length; }
        };
      }

      function installStorageShim() {
        try {
          Object.defineProperty(window, 'localStorage', { configurable: true, value: createMemoryStorage() });
        } catch (error) {}
        try {
          Object.defineProperty(window, 'sessionStorage', { configurable: true, value: createMemoryStorage() });
        } catch (error) {}
      }

      function isForbiddenUrl(value) {
        var cleaned = String(value || '').replace(/[\\u0000-\\u0020]+/g, '').toLowerCase();
        return cleaned.indexOf('javascript:') === 0 ||
          cleaned.indexOf('vbscript:') === 0 ||
          cleaned.indexOf('data:text/html') === 0;
      }

      function isRemoteUrl(value) {
        var cleaned = String(value || '').trim().toLowerCase();
        return cleaned.indexOf('http:') === 0 || cleaned.indexOf('https:') === 0 || cleaned.indexOf('//') === 0;
      }

      function exceedsSizeLimit(html, css, js) {
        var total = 0;
        try {
          total = new TextEncoder().encode(html + css + js).length;
        } catch (error) {
          total = (html.length + css.length + js.length) * 4;
        }
        return total > 200 * 1024;
      }

      function sanitizeTree(root) {
        var forbidden = {
          script: true, iframe: true, object: true, embed: true, link: true,
          meta: true, base: true, frame: true, frameset: true
        };
        var urlAttributes = {
          href: true, src: true, 'xlink:href': true, poster: true
        };
        var strippedAttributes = {
          action: true, method: true, target: true, formaction: true,
          ping: true, srcset: true, srcdoc: true
        };
        var nodes = root.querySelectorAll('*');
        for (var index = 0; index < nodes.length; index += 1) {
          var node = nodes[index];
          if (!node.parentNode) continue;
          var tagName = node.tagName ? node.tagName.toLowerCase() : '';
          if (forbidden[tagName]) {
            node.parentNode.removeChild(node);
            continue;
          }
          var attributes = node.attributes;
          for (var attrIndex = attributes.length - 1; attrIndex >= 0; attrIndex -= 1) {
            var attrName = attributes[attrIndex].name;
            var lowerName = attrName.toLowerCase();
            var value = attributes[attrIndex].value;
            if (lowerName.indexOf('on') === 0 || strippedAttributes[lowerName]) {
              node.removeAttribute(attrName);
              continue;
            }
            if (urlAttributes[lowerName] && (isForbiddenUrl(value) || isRemoteUrl(value))) {
              node.removeAttribute(attrName);
              continue;
            }
            if (lowerName === 'style' && /url\\(\\s*['"]?\\s*(?:https?:)?\\/\\//i.test(value)) {
              node.removeAttribute(attrName);
            }
          }
        }
      }

      function render(html, css, js, language) {
        var currentId = requestId;
        if (exceedsSizeLimit(html, css, js)) {
          failed = true;
          loaded = false;
          post('arcorbit-preview-error', { message: 'Preview is too large to render.' });
          return;
        }
        installStorageShim();
        document.documentElement.lang = language;
        document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';

        if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        if (appScript && appScript.parentNode) appScript.parentNode.removeChild(appScript);
        styleEl = document.createElement('style');
        styleEl.id = 'arcorbit-preview-styles';
        styleEl.textContent = css;
        (document.head || document.documentElement).appendChild(styleEl);

        var parsed = new DOMParser().parseFromString(html, 'text/html');
        sanitizeTree(parsed.body);
        var body = document.body;
        body.innerHTML = '';
        body.removeAttribute('class');
        body.removeAttribute('style');
        var bodyAttributes = parsed.body.attributes;
        for (var attrIndex = 0; attrIndex < bodyAttributes.length; attrIndex += 1) {
          var attrName = bodyAttributes[attrIndex].name;
          var lowerName = attrName.toLowerCase();
          if (lowerName === 'class' || lowerName === 'style' || lowerName === 'dir' || lowerName === 'lang' || lowerName.indexOf('data-') === 0) {
            try { body.setAttribute(attrName, bodyAttributes[attrIndex].value); } catch (error) {}
          }
        }
        if (!body.getAttribute('dir')) body.setAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
        if (!body.getAttribute('lang')) body.setAttribute('lang', language);

        var fragment = document.createDocumentFragment();
        while (parsed.body.firstChild) {
          fragment.appendChild(document.adoptNode(parsed.body.firstChild));
        }
        body.appendChild(fragment);

        appScript = document.createElement('script');
        appScript.id = 'arcorbit-preview-script';
        appScript.textContent = dialogNeutralizer + js;
        try {
          (document.body || document.documentElement).appendChild(appScript);
        } catch (error) {
          failed = true;
          post('arcorbit-preview-error', {
            message: safeMessage(error && error.message ? error.message : 'Preview script failed to start')
          });
          return;
        }
        if (failed || requestId !== currentId) return;
        loaded = true;
        post('arcorbit-preview-loaded', {});
      }

      window.addEventListener('error', function (event) {
        if (!requestId) return;
        var message = event && event.message ? event.message : 'Preview script error';
        failed = true;
        loaded = false;
        post('arcorbit-preview-error', { message: safeMessage(message) });
      });

      window.addEventListener('unhandledrejection', function (event) {
        if (!requestId) return;
        var reason = event ? event.reason : null;
        var message = reason && reason.message ? reason.message : (reason ? String(reason) : 'Preview promise rejection');
        failed = true;
        loaded = false;
        post('arcorbit-preview-error', { message: safeMessage(message) });
      });

      window.addEventListener('message', function (event) {
        if (window.parent === window || event.source !== window.parent) return;
        var data = event.data;
        if (!data || typeof data !== 'object' || data.type !== 'arcorbit-preview-load') return;
        var id = typeof data.requestId === 'string' ? data.requestId.slice(0, 80) : '';
        if (!id) return;
        var files = data.files && typeof data.files === 'object' ? data.files : {};
        var html = typeof files.html === 'string' ? files.html : '';
        var css = typeof files.css === 'string' ? files.css : '';
        var js = typeof files.js === 'string' ? files.js : '';
        var language = data.language === 'ar' ? 'ar' : 'en';
        requestId = id;
        failed = false;
        loaded = false;
        if (!document.body) {
          document.addEventListener('DOMContentLoaded', function () {
            if (requestId === id) render(html, css, js, language);
          }, { once: true });
          return;
        }
        render(html, css, js, language);
      });
    })();
  </script>
</head>
<body></body>
</html>
`
