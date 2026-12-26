"""Check repository-relative Markdown links and the registry's rule-to-test map."""
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]


def anchors(text):
    ids = set(re.findall(r'<a id="([^"]+)">', text))
    for heading in re.findall(r"^#{1,6} (.+)$", text, re.MULTILINE):
        ids.add(re.sub(r"[^\w -]", "", heading.lower()).replace(" ", "-"))
    return ids


def main():
    files = subprocess.check_output(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"], cwd=ROOT
    ).decode().split("\0")
    paths = {ROOT / f for f in files if f}
    pages = {p: p.read_text(encoding="utf-8") for p in paths if p.suffix == ".md"}
    problems = []
    for page, content in pages.items():
        for link in re.findall(r"\]\(([^)]+)\)", content):
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            target = (page.parent / unquote(url.path)).resolve() if url.path else page
            if target not in paths or (url.fragment and unquote(url.fragment) not in anchors(pages.get(target, ""))):
                problems.append(f"{page.relative_to(ROOT)}: broken link {link}")

    rules = pages[ROOT / "Documentation/Architecture.md"]
    listed = set(re.findall(r"`((?:test|invariant|check_)\w+)`", rules))
    actual = set()
    for path in paths:
        if path.name.endswith(".t.sol"):
            actual.update(re.findall(r"function\s+((?:test|invariant|check_)\w+)\(", path.read_text(encoding="utf-8")))
    if not actual or actual != listed:
        problems.append(f"Unmapped tests: {sorted(actual - listed)}. Missing tests: {sorted(listed - actual)}")
    if problems:
        raise SystemExit("\n".join(problems))
    print(f"Checked local links in {len(pages)} documents and references to {len(actual)} Solidity tests.")


if __name__ == "__main__":
    main()
