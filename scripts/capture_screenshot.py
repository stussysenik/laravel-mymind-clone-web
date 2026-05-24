#!/usr/bin/env python3
"""Capture a screenshot of a URL using Playwright.

Usage: python3 capture_screenshot.py <url> <output_path>

Outputs JSON with path on success, error on failure.
"""

import json
import sys
import os

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print(json.dumps({"success": False, "error": "playwright not installed. Run: pip install playwright && playwright install chromium"}))
    sys.exit(1)


def capture(url: str, card_id: str) -> dict:
    output_dir = os.environ.get("SCREENSHOT_DIR", "/tmp/screenshots")
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, f"{card_id}.png")

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 800})
            page.goto(url, timeout=30000, wait_until="networkidle")
            page.screenshot(path=output_path, full_page=False)
            browser.close()
    except Exception as e:
        return {"success": False, "error": str(e)}

    return {"success": True, "path": output_path}


if __name__ == "__main__":
    if len(sys.argv) < 3:
        result = {"success": False, "error": "Usage: capture_screenshot.py <url> <card_id>"}
    else:
        result = capture(sys.argv[1], sys.argv[2])

    print(json.dumps(result))
