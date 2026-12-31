"""Dreams wait in its own window: the same site, opened from the dist folder."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def site_path(root: Path) -> Path:
    page = root / "dist" / "index.html"
    if not page.is_file():
        raise SystemExit("Build the site first: npm install, then npm run build")
    return page


def main() -> None:
    page = site_path(ROOT)
    import webview  # here, so the tests run without it

    webview.settings["ALLOW_DOWNLOADS"] = True  # for the video
    webview.create_window("Dreams wait", str(page), width=1280, height=800, min_size=(400, 600), background_color="#1a1440")
    webview.start(http_server=True)


if __name__ == "__main__":
    main()
