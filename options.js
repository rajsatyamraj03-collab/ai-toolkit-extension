const apiKeyInput = document.getElementById("apiKey");
const showKey = document.getElementById("showKey");
const status = document.getElementById("status");

(async function load() {
  const { geminiApiKey } = await chrome.storage.local.get("geminiApiKey");
  if (geminiApiKey) apiKeyInput.value = geminiApiKey;
})();

showKey.addEventListener("change", () => {
  apiKeyInput.type = showKey.checked ? "text" : "password";
});

document.getElementById("saveBtn").addEventListener("click", async () => {
  const key = apiKeyInput.value.trim();
  await chrome.storage.local.set({ geminiApiKey: key });
  status.textContent = key ? "Saved ✓ You're all set." : "Key cleared.";
  setTimeout(() => (status.textContent = ""), 2500);
});
