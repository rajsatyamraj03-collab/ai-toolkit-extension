// content.js — runs on every page. Handles Focus mode: site blocker + clickbait blur.

(async function () {
  const { blockerEnabled, blocklist = [], clickbaitEnabled } = await chrome.storage.local.get([
    "blockerEnabled",
    "blocklist",
    "clickbaitEnabled",
  ]);

  const host = location.hostname.replace(/^www\./, "");

  // ---------- Site Blocker ----------
  if (blockerEnabled && blocklist.some((b) => host.includes(b.replace(/^www\./, "")))) {
    showBlockOverlay();
    return; // don't bother with clickbait blur if we're blocking the whole page
  }

  // ---------- Clickbait Blur ----------
  if (clickbaitEnabled) {
    initClickbaitBlur();
  }

  function showBlockOverlay() {
    document.documentElement.innerHTML = "";
    const style = document.createElement("style");
    style.textContent = `
      body { margin:0; height:100vh; display:flex; align-items:center; justify-content:center;
             background:#0f1117; color:#eef0f5; font-family:-apple-system,Segoe UI,Roboto,sans-serif; }
      .block-card { text-align:center; max-width:360px; padding:32px; }
      .block-card h1 { font-size:20px; margin-bottom:8px; }
      .block-card p { color:#9aa1b2; font-size:13.5px; line-height:1.5; }
      .block-emoji { font-size:40px; margin-bottom:12px; }
      .block-btn { margin-top:18px; background:linear-gradient(135deg,#6366f1,#8b5cf6); color:white;
                   border:none; padding:10px 18px; border-radius:10px; font-size:13px; cursor:pointer; }
    `;
    document.head.appendChild(style);
    const wrap = document.createElement("body");
    document.documentElement.appendChild(wrap);
    wrap.innerHTML = `
      <div class="block-card">
        <div class="block-emoji">🧘</div>
        <h1>Stay focused</h1>
        <p>${host} is on your blocklist. Turn off the blocker in the AI Toolkit extension if you need through-access.</p>
        <button class="block-btn" id="__toolkit_leave">Take me back</button>
      </div>`;
    document.getElementById("__toolkit_leave").addEventListener("click", () => history.back());
  }

  function initClickbaitBlur() {
    const CLICKBAIT_PATTERNS = [
      /you won'?t believe/i,
      /this one (trick|weird)/i,
      /what happened next/i,
      /number \d+ will (shock|surprise)/i,
      /doctors hate/i,
      /gone wrong/i,
      /the reason will/i,
      /\bshocking\b/i,
      /\bwill blow your mind\b/i,
    ];

    function looksLikeClickbait(text) {
      if (!text || text.length < 8) return false;
      return CLICKBAIT_PATTERNS.some((re) => re.test(text));
    }

    function blurElement(el) {
      if (el.dataset.__toolkitBlurred) return;
      el.dataset.__toolkitBlurred = "1";
      el.style.filter = "blur(6px)";
      el.style.transition = "filter .15s";
      el.style.cursor = "pointer";
      el.title = "Blurred by AI Toolkit (looked like clickbait) — click to reveal";
      el.addEventListener(
        "click",
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          el.style.filter = "none";
        },
        { once: true, capture: true }
      );
    }

    function scan(root = document.body) {
      const candidates = root.querySelectorAll("h1, h2, h3, a, span, p");
      candidates.forEach((el) => {
        if (el.children.length > 3) return; // skip big containers
        const text = el.innerText || "";
        if (looksLikeClickbait(text)) blurElement(el);
      });
    }

    scan();
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node.nodeType === 1) scan(node);
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
