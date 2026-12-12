"""Build a local, single-tab Jellyfin Web preview for DevTools Sources > Snippets."""
from pathlib import Path
import json

theme = Path(__file__).resolve().parent / "Theme"
css = "\n".join((theme / name).read_text(encoding="utf-8") for name in (
    "ElegantFin-jellyfin-theme-build-latest-minified.css", "cue-sheet.css", "cue-adaptive.css"
))
print("""(() => {
    if (!document.querySelector('#indexPage') || !window.ApiClient?.getCurrentUserId?.()) {
        throw new Error('Open Home in a signed-in Jellyfin Web tab first.');
    }
    const style = document.createElement('style');
    style.id = 'cue-preview';
    document.getElementById(style.id)?.remove();""")
print("    style.textContent = " + json.dumps(css) + ";")
print("    document.head.append(style);")
print((theme / "cue-sheet.js").read_text(encoding="utf-8"))
print("})();")
