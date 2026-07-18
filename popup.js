// popup.js
const $ = (id) => document.getElementById(id);

// ---------- Tabs ----------
document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

$("settingsBtn").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

// ---------- Helpers ----------
function setStatus(el, msg, type = "") {
  el.textContent = msg;
  el.className = "status" + (type ? " " + type : "");
}

async function getApiKey() {
  const { geminiApiKey } = await chrome.storage.local.get("geminiApiKey");
  return geminiApiKey || "";
}

async function callGemini(prompt) {
  const apiKey = await getApiKey();
  if (!apiKey) {
    throw new Error("NO_KEY");
  }
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`API_ERROR: ${res.status} ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("\n");
  if (!text) throw new Error("EMPTY_RESPONSE");
  return text.trim();
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function friendlyError(err, statusEl) {
  const msg = err.message || String(err);
  if (msg === "NO_KEY") {
    setStatus(statusEl, "Add your Gemini API key in Settings ⚙️ first.", "error");
  } else if (msg.startsWith("API_ERROR")) {
    setStatus(statusEl, "API error — check your key/quota. " + msg.slice(0, 80), "error");
  } else {
    setStatus(statusEl, "Something went wrong: " + msg.slice(0, 100), "error");
  }
}

// Pick up any text queued by the right-click "Rewrite with AI Toolkit" menu
(async function checkPendingContextMenuAction() {
  const { pendingRewriteText, pendingSummarize } = await chrome.storage.local.get([
    "pendingRewriteText",
    "pendingSummarize",
  ]);
  if (pendingRewriteText) {
    document.querySelector('.tab[data-tab="rewrite"]').click();
    $("rewriteInput").value = pendingRewriteText;
    await chrome.storage.local.remove("pendingRewriteText");
  } else if (pendingSummarize) {
    await chrome.storage.local.remove("pendingSummarize");
    // user is already on the summarize tab by default; just let them click Summarize
  }
})();

// ---------- SUMMARIZE ----------
(async function initSummarizeTab() {
  const tab = await getActiveTab();
  const hint = $("pageHint");
  if (!tab) return;
  if (tab.url && tab.url.includes("youtube.com/watch")) {
    hint.textContent = "YouTube video detected — I'll pull the transcript/captions.";
  } else {
    hint.textContent = `Ready to summarize: ${tab.title ? tab.title.slice(0, 60) : tab.url}`;
  }
})();

$("summarizeBtn").addEventListener("click", async () => {
  const statusEl = $("summarizeStatus");
  const resultEl = $("summarizeResult");
  const actionsEl = $("summarizeActions");
  const style = $("summaryStyle").value;
  const btn = $("summarizeBtn");

  resultEl.hidden = true;
  actionsEl.hidden = true;
  btn.disabled = true;
  setStatus(statusEl, "Reading the page…");

  try {
    const tab = await getActiveTab();
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractPageContent,
    });

    if (!result || !result.text || result.text.trim().length < 40) {
      throw new Error("Couldn't find readable content on this page.");
    }

    setStatus(statusEl, "Summarizing with AI…");

    const styleInstructions = {
      bullets: "Summarize as 5-8 concise bullet points.",
      tldr: "Summarize in a single punchy TL;DR sentence.",
      detailed: "Write a detailed, well-structured summary in 3-4 short paragraphs.",
      keypoints: "List the key takeaways as bullet points. If timestamps or chapter markers are present in the content, reference them.",
    };

    const prompt = `You are a helpful summarization assistant. ${styleInstructions[style]}
Content title: ${result.title}
Content type: ${result.isYouTube ? "YouTube video transcript/captions" : "Web article"}

Content:
"""
${result.text.slice(0, 15000)}
"""

Respond with ONLY the summary, no preamble.`;

    const summary = await callGemini(prompt);
    resultEl.textContent = summary;
    resultEl.hidden = false;
    actionsEl.hidden = false;
    setStatus(statusEl, "Done ✓", "ok");
  } catch (err) {
    friendlyError(err, statusEl);
  } finally {
    btn.disabled = false;
  }
});

$("copySummary").addEventListener("click", () => {
  navigator.clipboard.writeText($("summarizeResult").textContent);
  setStatus($("summarizeStatus"), "Copied to clipboard ✓", "ok");
});

$("notesFromSummary").addEventListener("click", async () => {
  const tab = await getActiveTab();
  const { notes = [] } = await chrome.storage.local.get("notes");
  notes.unshift({
    title: tab?.title || "Untitled",
    url: tab?.url || "",
    content: $("summarizeResult").textContent,
    date: new Date().toISOString(),
  });
  await chrome.storage.local.set({ notes: notes.slice(0, 200) });
  setStatus($("summarizeStatus"), "Saved as note ✓", "ok");
});

// Injected into the page to extract readable text (article or YouTube transcript)
function extractPageContent() {
  const isYouTube = location.hostname.includes("youtube.com") && location.pathname === "/watch";
  const title = document.title || "";

  if (isYouTube) {
    // Try to grab visible transcript segments if the transcript panel is open
    const segments = Array.from(document.querySelectorAll("ytd-transcript-segment-renderer"))
      .map((el) => el.innerText)
      .join(" ");
    if (segments && segments.length > 100) {
      return { text: segments, title, isYouTube: true };
    }
    // Fallback: use video description
    const desc = document.querySelector("#description-inline-expander, #description")?.innerText || "";
    return {
      text: desc || document.body.innerText.slice(0, 8000),
      title,
      isYouTube: true,
      note: "No open transcript found — used description/page text instead. Open the transcript panel on YouTube for best results.",
    };
  }

  // Generic article extraction: prefer <article>, else largest text block
  const article = document.querySelector("article");
  if (article && article.innerText.length > 200) {
    return { text: article.innerText, title, isYouTube: false };
  }

  const candidates = Array.from(document.querySelectorAll("main, #content, .content, .post, .article"));
  let best = "";
  for (const c of candidates) {
    if (c.innerText && c.innerText.length > best.length) best = c.innerText;
  }
  if (best.length > 200) return { text: best, title, isYouTube: false };

  return { text: document.body.innerText.slice(0, 15000), title, isYouTube: false };
}

// ---------- REWRITE ----------
$("getSelectionBtn").addEventListener("click", async () => {
  const tab = await getActiveTab();
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.getSelection()?.toString() || "",
    });
    if (result) {
      $("rewriteInput").value = result;
      setStatus($("rewriteStatus"), "Selection loaded ✓", "ok");
    } else {
      setStatus($("rewriteStatus"), "No text selected on the page.", "error");
    }
  } catch {
    setStatus($("rewriteStatus"), "Couldn't access this page's selection.", "error");
  }
});

$("rewriteBtn").addEventListener("click", async () => {
  const statusEl = $("rewriteStatus");
  const resultEl = $("rewriteResult");
  const actionsEl = $("rewriteActions");
  const input = $("rewriteInput").value.trim();
  const tone = $("rewriteTone").value;
  const btn = $("rewriteBtn");

  if (!input) {
    setStatus(statusEl, "Paste or select some text first.", "error");
    return;
  }

  resultEl.hidden = true;
  actionsEl.hidden = true;
  btn.disabled = true;
  setStatus(statusEl, "Rewriting…");

  try {
    const prompt = `Rewrite the following text in a ${tone} tone. Keep the core meaning and key facts intact. Fix any grammar issues. Respond with ONLY the rewritten text, no preamble or explanation.

Text:
"""
${input.slice(0, 8000)}
"""`;
    const rewritten = await callGemini(prompt);
    resultEl.textContent = rewritten;
    resultEl.hidden = false;
    actionsEl.hidden = false;
    setStatus(statusEl, "Done ✓", "ok");
  } catch (err) {
    friendlyError(err, statusEl);
  } finally {
    btn.disabled = false;
  }
});

$("copyRewrite").addEventListener("click", () => {
  navigator.clipboard.writeText($("rewriteResult").textContent);
  setStatus($("rewriteStatus"), "Copied to clipboard ✓", "ok");
});

$("replaceSelection").addEventListener("click", async () => {
  const tab = await getActiveTab();
  const newText = $("rewriteResult").textContent;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (text) => {
        const el = document.activeElement;
        if (el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && el.type === "text"))) {
          const start = el.selectionStart ?? 0;
          const end = el.selectionEnd ?? el.value.length;
          el.value = el.value.slice(0, start) + text + el.value.slice(end);
          el.dispatchEvent(new Event("input", { bubbles: true }));
        } else {
          const sel = window.getSelection();
          if (sel && sel.rangeCount > 0) {
            const range = sel.getRangeAt(0);
            range.deleteContents();
            range.insertNode(document.createTextNode(text));
          } else {
            navigator.clipboard.writeText(text);
          }
        }
      },
      args: [newText],
    });
    setStatus($("rewriteStatus"), "Replaced on page ✓ (or copied if no editable field was focused)", "ok");
  } catch {
    setStatus($("rewriteStatus"), "Couldn't replace — copy instead.", "error");
  }
});

// ---------- FOCUS ----------
async function loadFocusSettings() {
  const { clickbaitEnabled, blockerEnabled, blocklist = [] } = await chrome.storage.local.get([
    "clickbaitEnabled",
    "blockerEnabled",
    "blocklist",
  ]);
  $("clickbaitToggle").checked = !!clickbaitEnabled;
  $("blockerToggle").checked = !!blockerEnabled;
  $("blocklistInput").value = blocklist.join("\n");
}
loadFocusSettings();

$("clickbaitToggle").addEventListener("change", async (e) => {
  await chrome.storage.local.set({ clickbaitEnabled: e.target.checked });
});

$("blockerToggle").addEventListener("change", async (e) => {
  await chrome.storage.local.set({ blockerEnabled: e.target.checked });
});

$("saveBlocklist").addEventListener("click", async () => {
  const lines = $("blocklistInput").value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  await chrome.storage.local.set({ blocklist: lines });
  const original = $("saveBlocklist").textContent;
  $("saveBlocklist").textContent = "Saved ✓";
  setTimeout(() => ($("saveBlocklist").textContent = original), 1200);
});
