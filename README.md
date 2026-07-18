# AI Toolkit — Chrome Extension

A single extension that combines three of the trending ideas:

1. **Summarize** — summarizes the current article or YouTube video (pulls the open transcript if available) into bullets, a TL;DR, a detailed summary, or key takeaways.
2. **Rewrite** — rewrites selected text or pasted text (e.g. emails) in a chosen tone: professional, friendly, concise, confident, formal, casual, persuasive. Also available via right-click → "Rewrite with AI Toolkit".
3. **Focus** — blurs headlines that match common clickbait patterns (click to reveal), and a site blocker that shows a "Stay focused" screen on sites you list.

Built with vanilla HTML/CSS/JS, Chrome Extension **Manifest V3**, and the **Gemini API** (`gemini-2.0-flash`). No build step required.

---

## 1. Install as an unpacked extension

1. Open Chrome and go to `chrome://extensions`
2. Turn on **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select this folder (`ai-toolkit-extension`)
5. The ✦ icon appears in your toolbar — pin it for easy access

## 2. Add your API key (free)

1. Click the extension icon → the ⚙️ settings icon (or right-click the icon → Options)
2. Go to [aistudio.google.com/apikey](https://aistudio.google.com/apikey), sign in, click **Create API key**
3. Paste the key into the settings page and click **Save**

The key is stored only in `chrome.storage.local` on your machine and is sent directly to Google's API — it never passes through any other server.

## 3. Use it

- **Summarize tab**: open any article or a YouTube video (open the transcript panel on YouTube first for best results), pick a style, click "Summarize this page."
- **Rewrite tab**: select text on any page, click "Get page selection" (or paste text directly), pick a tone, click "Rewrite." You can copy the result or try to replace it directly on the page. You can also right-click selected text anywhere → **Rewrite with AI Toolkit**.
- **Focus tab**: toggle on Clickbait blur and/or Site blocker, list blocked domains one per line (e.g. `youtube.com`, `twitter.com`), and Save.

---

## File structure

```
ai-toolkit-extension/
├── manifest.json       # MV3 config
├── popup.html/.css/.js # Main UI (3 tabs: Summarize, Rewrite, Focus)
├── content.js           # Runs on every page: clickbait blur + block overlay
├── background.js        # Service worker: right-click context menus
├── options.html/.js     # API key settings page
└── icons/                # Extension icons (16/32/48/128px)
```

## Notes & things you could extend next

- Swap `gemini-2.0-flash` in `popup.js` for another Gemini model, or point `callGemini()` at OpenAI's API instead if you prefer.
- The clickbait detector currently uses simple regex patterns — you could send headline text to Gemini for smarter detection.
- The site blocker currently blurs/blocks via a content script; for a stricter block you could switch to the `declarativeNetRequest` API.
- To publish to the Chrome Web Store, you'll need a $5 one-time developer account and to zip this folder for upload.
