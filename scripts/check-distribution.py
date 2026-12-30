"""Check Outfita's distribution pages. Add --live to check the published site too."""

import argparse
import json
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urldefrag, urljoin, urlsplit
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener


ROOT = Path(__file__).resolve().parents[1] / "docs"
SITE = "https://dm94.github.io/outfita/"
REPO = "https://github.com/dm94/outfita"
APK = REPO + "/releases/latest/download/app-release.apk"
EMAIL = "mailto:support@deeme.dev"
PAGES = ("", "obtainium/", "privacy/")


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.ids = set()
        self.links = set()
        self.assets = set()
        self.text = []
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == "meta" and dict(attrs).get("property") == "og:image":
            self.assets.add(dict(attrs)["content"])
        for key, value in attrs:
            if not value:
                continue
            if key == "id":
                self.ids.add(value)
            elif key == "href" and tag == "a":
                self.links.add(value)
            elif key in ("src", "href", "poster"):
                self.assets.add(value)
            elif key == "srcset" and not value.startswith("data:"):
                self.assets.update(item.split()[0] for item in value.split(",") if item.strip())

    def handle_data(self, text):
        self.text.append(text)


class SecureRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urlsplit(newurl).scheme != "https":
            raise ValueError("Non-HTTPS redirect")
        # urllib otherwise turns a HEAD into a GET, including on the APK CDN.
        return Request(newurl, method=req.get_method())


def fetch(url, read=False):
    request = Request(url, method="GET" if read else "HEAD")
    opener = build_opener(SecureRedirect)
    opener.addheaders = [("User-Agent", "OutfitaLinkChecker/1.0 (+https://github.com/dm94/outfita)")]
    try:
        try:
            response = opener.open(request, timeout=20)
        except HTTPError as error:
            if read or url == APK or error.code not in (403, 405, 501):
                raise
            error.close()
            response = opener.open(Request(url), timeout=20)
    except OSError as error:
        raise ValueError(f"{url}: {error}") from error
    with response:
        if response.status != 200 or response.headers.get("Content-Length") == "0":
            raise ValueError(f"{url} returned an empty or unsuccessful response")
        if read:
            return response.read().decode("utf-8-sig")


def check(root, live=False):
    # Exact spelling matters on Pages, even when running from a Windows checkout.
    files = {path.relative_to(root).as_posix(): path for path in root.rglob("*") if path.is_file()}
    pages = {}
    pending = list(PAGES)
    checked = set()
    anchors = []
    while pending:
        route = pending.pop()
        if route in checked:
            continue
        checked.add(route)
        name = route + "index.html" if not route or route.endswith("/") else route
        url = SITE + route
        if name not in files or files[name].stat().st_size == 0:
            raise ValueError(f"Missing or empty file: {name}")
        is_text = name.endswith((".html", ".css"))
        if live:
            source = fetch(url, read=is_text)
        elif is_text:
            source = files[name].read_text(encoding="utf-8-sig")
        if not is_text:
            continue

        if name.endswith(".html"):
            page = Page(source)
            pages[route] = page
            refs = page.links | page.assets
        else:
            refs = set(re.findall(r"""url\(\s*['"]?([^'")\s]+)""", source))
        for ref in sorted(refs):
            target, fragment = urldefrag(urljoin(url, ref))
            parsed = urlsplit(target)
            if parsed.scheme in ("mailto", "data", "obtainium"):
                continue
            if parsed.scheme != "https":
                raise ValueError(f"{name}: unexpected URL scheme in {ref}")
            if parsed.netloc != urlsplit(SITE).netloc:
                if live and target not in checked:
                    fetch(target)
                    checked.add(target)
                continue
            if not target.startswith(SITE):
                raise ValueError(f"{name}: link escapes the site root: {ref}")
            local = unquote(parsed.path[len(urlsplit(SITE).path):])
            if local.endswith("index.html"):
                local = local[:-len("index.html")]
            pending.append(local)
            if fragment:
                anchors.append((name, local, unquote(fragment)))

    for name, local, fragment in anchors:
        if local in pages and fragment not in pages[local].ids:
            raise ValueError(f"{name}: missing target {local}#{fragment}")
    home = pages[""]
    for route in PAGES[1:]:
        if not any(urljoin(SITE, ref).split("#")[0] in (SITE + route, SITE + route + "index.html")
                   for ref in home.links):
            raise ValueError(f"Homepage must link to {route}")
    if APK not in home.links:
        raise ValueError("Homepage is missing the latest signed APK link")
    for route in ("", "privacy/"):
        if not any(link.split("?")[0] == EMAIL for link in pages[route].links):
            raise ValueError(f"{route}index.html is missing the support email")
    obtainium = pages["obtainium/"]
    imports = [url for url in obtainium.links if url.startswith("obtainium://app/")]
    if len(imports) != 1:
        raise ValueError("Expected one Obtainium import link")
    config = json.loads(unquote(imports[0].removeprefix("obtainium://app/")))
    if config != {"id": "com.outfita", "url": REPO, "author": "dm94", "name": "Outfita"}:
        raise ValueError("Unexpected Obtainium configuration")
    if "qr.png" not in obtainium.assets:
        raise ValueError("Missing QR code")
    if REPO not in obtainium.links and REPO not in "".join(obtainium.text):
        raise ValueError("Missing manual GitHub repository fallback for Obtainium")
    return len(checked)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help=f"Also check {SITE} and linked resources")
    args = parser.parse_args()
    try:
        print(f"Local checks passed ({check(ROOT)} pages and resources)")
        if args.live:
            print(f"Published checks passed ({check(ROOT, live=True)} URLs)")
    except (OSError, ValueError) as error:
        sys.exit(f"Distribution check failed: {error}")
