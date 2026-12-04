// Telegram Bot API proxy for Google Apps Script.
//
// Deploy as a Web app (Execute as: Me, Who has access: Anyone) and use
//   https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec
// instead of https://api.telegram.org.
//
// Optional settings: Project Settings > Script properties
//   ACCESS_KEY     Secret first path segment: .../exec/<ACCESS_KEY>/bot<TOKEN>/getMe
//   UPSTREAM_HOST  Host to forward to. Default: api.telegram.org
//
// Limits of Apps Script: JSON and form (urlencoded) requests work; file
// uploads (multipart) and file downloads do not, and the HTTP status is always
// 200 (check "ok" in the JSON). Use the Cloudflare or Vercel version for those.

var DEFAULT_UPSTREAM = 'api.telegram.org';

function doGet(e) {
  return handle_(e, 'get');
}

function doPost(e) {
  return handle_(e, 'post');
}

function output_(body, mimeType) {
  return ContentService.createTextOutput(body).setMimeType(mimeType || ContentService.MimeType.JSON);
}

function error_(code, description) {
  return output_(JSON.stringify({ ok: false, error_code: code, description: description }));
}

// Returns {path, query}, or null when the ?path= value is malformed. The path
// comes from the URL after /exec, or from the ?path= parameter as a fallback.
function resolveRequest_(e) {
  var path = e.pathInfo || '';
  var pairs = e.queryString ? e.queryString.split('&') : [];
  var rest = [];
  for (var i = 0; i < pairs.length; i++) {
    if (pairs[i].indexOf('path=') === 0) {
      if (!path) {
        try {
          path = decodeURIComponent(pairs[i].substring(5).replace(/\+/g, ' '));
        } catch (err) {
          return null;
        }
      }
    } else if (pairs[i]) {
      rest.push(pairs[i]);
    }
  }
  var segments = path.split('/');
  var clean = [];
  for (var j = 0; j < segments.length; j++) {
    if (segments[j] === '..' || segments[j] === '.') return null;
    if (segments[j] !== '') clean.push(segments[j]);
  }
  return { segments: clean, query: rest.join('&') };
}

function handle_(e, method) {
  var props = PropertiesService.getScriptProperties();
  var accessKey = props.getProperty('ACCESS_KEY') || '';
  var upstream = props.getProperty('UPSTREAM_HOST') || DEFAULT_UPSTREAM;
  if (accessKey && (!/^[A-Za-z0-9._~-]+$/.test(accessKey) || /^\.+$/.test(accessKey))) {
    return error_(500, 'Invalid ACCESS_KEY: use only letters, digits, - . _ ~');
  }

  var request = resolveRequest_(e);
  if (!request) return error_(400, 'Bad Request');
  var segments = request.segments;
  if (accessKey) {
    if (segments[0] !== accessKey) return error_(404, 'Not Found');
    segments = segments.slice(1);
  }
  if (!/^[a-z0-9.-]+$/i.test(upstream)) return error_(500, 'Invalid UPSTREAM_HOST');

  if (segments.length === 0) {
    return output_(
      JSON.stringify({
        ok: true,
        description: 'Telegram proxy is running. Use this address instead of https://api.telegram.org',
      })
    );
  }

  var options = { method: method, muteHttpExceptions: true, followRedirects: false };
  if (method === 'post' && e.postData) {
    var type = e.postData.type || '';
    if (type.toLowerCase().indexOf('multipart/') === 0) {
      return error_(415, 'Unsupported Media Type: use the Cloudflare or Vercel proxy for file uploads');
    }
    options.contentType = type;
    options.payload = e.postData.contents;
  }

  // Encode every segment, so characters like ? or # can't change the URL structure.
  // ":" is valid in a path and is kept as is (bot tokens contain it).
  var path =
    '/' +
    segments
      .map(function (segment) {
        return encodeURIComponent(segment).replace(/%3A/gi, ':');
      })
      .join('/');
  var url = 'https://' + upstream + path + (request.query ? '?' + request.query : '');
  var response;
  try {
    response = UrlFetchApp.fetch(url, options);
  } catch (err) {
    return error_(502, 'Bad Gateway: could not reach Telegram');
  }
  return output_(response.getContentText());
}
