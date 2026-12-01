"""Validate static tutorial pages without third-party dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.ids = set()
        self.duplicates = []
        self.links = []
        self.h1_count = 0
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "h1":
            self.h1_count += 1
        identifier = attrs.get("id")
        if identifier:
            if identifier in self.ids:
                self.duplicates.append(identifier)
            self.ids.add(identifier)
        for key in ("href", "src"):
            if attrs.get(key):
                self.links.append(attrs[key])


def main():
    files = [*ROOT.glob("*.html")]
    for directory in ("app", "chapters", "appendix", "partials"):
        files.extend((ROOT / directory).glob("*.html"))
    pages = {path.resolve(): Page(path) for path in files}
    errors = []
    links = 0
    for path, page in pages.items():
        relative = path.relative_to(ROOT)
        if "partials" not in relative.parts and page.h1_count != 1:
            errors.append(f"{relative}: expected one H1, got {page.h1_count}")
        errors.extend(f"{relative}: duplicate ID {item}" for item in page.duplicates)
        for href in page.links:
            shared = "{{base}}" in href
            parts = urlsplit(href.replace("{{base}}", ""))
            if parts.scheme or parts.netloc:
                continue
            base = ROOT if shared else path.parent
            target = (base / unquote(parts.path)).resolve() if parts.path else path
            if target.is_dir():
                target = target / "index.html"
            links += 1
            if not target.exists():
                errors.append(f"{relative}: missing {href}")
            elif parts.fragment and target in pages:
                if unquote(parts.fragment) not in pages[target].ids:
                    errors.append(f"{relative}: missing anchor {href}")
    if errors:
        print("\n".join(errors))
        raise SystemExit(1)
    print(f"PASS: {len(pages)} HTML files, {links} local references, no missing targets or duplicate IDs")


if __name__ == "__main__":
    main()
