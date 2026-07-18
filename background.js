// background.js — service worker

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "toolkit-rewrite",
    title: "Rewrite with AI Toolkit",
    contexts: ["selection"],
  });
  chrome.contextMenus.create({
    id: "toolkit-summarize",
    title: "Summarize this page with AI Toolkit",
    contexts: ["page"],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "toolkit-rewrite" && info.selectionText) {
    await chrome.storage.local.set({ pendingRewriteText: info.selectionText });
    chrome.action.openPopup?.().catch(() => {
      // openPopup isn't available in all contexts; storage flag is enough,
      // popup.js can check it on load in a future version.
    });
  }
  if (info.menuItemId === "toolkit-summarize") {
    await chrome.storage.local.set({ pendingSummarize: true });
  }
});
