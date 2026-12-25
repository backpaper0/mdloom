/** Where the page subscribes to the Preview's state (Server-Sent Events). */
export const EVENTS_PATH = "/__mdloom/events";

/** What the server sends whenever it changes, and on every (re)connection. */
export interface PreviewState {
  /** Changes whenever the page's HTML does, and across server restarts. */
  readonly version: string;
  /** The current conversion error, or null when the page is up to date. */
  readonly error: string | null;
}

/**
 * Runs inside the previewed page only, never in the Output. The page knows
 * the version it was built from, so it only has to compare it with the
 * server's current one: a rebuild and a restarted server look the same.
 *
 * Messages live in a shadow root so that Theme CSS can't affect them.
 */
export function buildClientScript(version: string): string {
  return `(function () {
  var version = ${JSON.stringify(version)};
  var scrollKey = "mdloom-preview-scroll";

  var saved = sessionStorage.getItem(scrollKey);
  if (saved !== null) {
    sessionStorage.removeItem(scrollKey);
    var position = JSON.parse(saved);
    var restore = function () {
      window.scrollTo({ left: position[0], top: position[1], behavior: "instant" });
    };
    restore();
    window.addEventListener("load", restore);
  }

  var host = document.createElement("div");
  host.id = "mdloom-preview";
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    "<style>" +
    "[hidden] { display: none !important; }" +
    "div { position: fixed; z-index: 2147483647; box-sizing: border-box; color: #fff; font: 14px/1.6 sans-serif; }" +
    "#error { left: 0; right: 0; bottom: 0; max-height: 50vh; overflow: auto; padding: 16px 24px; background: #7f1d1d; }" +
    "#error pre { margin: 8px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; font: 13px/1.6 monospace; }" +
    "#disconnected { top: 12px; left: 12px; padding: 6px 12px; border-radius: 4px; background: #374151; }" +
    "</style>" +
    '<div id="error" role="alert" hidden><strong>変換エラー</strong><pre></pre></div>' +
    '<div id="disconnected" role="status" hidden>切断されました</div>';
  document.body.appendChild(host);
  var errorBox = root.getElementById("error");
  var disconnectedBox = root.getElementById("disconnected");

  function connect() {
    var events = new EventSource(${JSON.stringify(EVENTS_PATH)});
    events.onopen = function () {
      disconnectedBox.hidden = true;
    };
    events.onmessage = function (event) {
      var state = JSON.parse(event.data);
      if (state.version !== version) {
        events.close();
        sessionStorage.setItem(scrollKey, JSON.stringify([window.scrollX, window.scrollY]));
        location.reload();
        return;
      }
      errorBox.querySelector("pre").textContent = state.error || "";
      errorBox.hidden = state.error === null;
    };
    events.onerror = function () {
      disconnectedBox.hidden = false;
      // The browser retries by itself unless it has given up for good.
      if (events.readyState === EventSource.CLOSED) {
        setTimeout(connect, 1000);
      }
    };
  }
  connect();
})();`;
}
