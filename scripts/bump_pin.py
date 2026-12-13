#!/usr/bin/env python3
"""Move the lawlean pin (.github/lawlean.ref) of this repository.

Shows the current pin, the head of origin/main of a lawlean checkout and the commits between them, asks for
confirmation and writes the pin file. It never commits or pushes.

    python scripts/bump_pin.py                    TUI when attached to a terminal, line mode otherwise
    python scripts/bump_pin.py --plain            line mode (no colours, no key reading)
    python scripts/bump_pin.py --plain --yes      non-interactive: write without asking
    python scripts/bump_pin.py --lawlean PATH     lawlean checkout (default: ../lawlean next to this repository)
    python scripts/bump_pin.py --ref SHA          pin this commit instead of the origin/main head
    python scripts/bump_pin.py --no-fetch         do not run `git fetch origin` first
    python scripts/bump_pin.py --check            only show the state; exit 1 when the pin is behind

Standard library only.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
PIN = REPO / ".github" / "lawlean.ref"
SHA = re.compile(r"^[0-9a-f]{40}$")
MAX_SHOWN = 40


def git(repo: Path, *args: str) -> str:
    r = subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise SystemExit(f"git {' '.join(args)} failed: {r.stderr.strip()}")
    return r.stdout.strip()


def read_pin() -> str:
    text = PIN.read_text(encoding="utf-8").strip() if PIN.exists() else ""
    return text if SHA.match(text) else ""


def read_key() -> str:
    """One key press without Enter; falls back to a line read."""
    try:
        import msvcrt  # type: ignore[import-not-found]
        return msvcrt.getwch().lower()
    except ImportError:
        pass
    try:
        import termios
        import tty
        fd = sys.stdin.fileno()
        old = termios.tcgetattr(fd)
        try:
            tty.setcbreak(fd)
            return sys.stdin.read(1).lower()
        finally:
            termios.tcsetattr(fd, termios.TCSADRAIN, old)
    except Exception:
        return (input() or "n")[:1].lower()


class Style:
    def __init__(self, on: bool) -> None:
        self.on = on

    def __call__(self, code: str, text: str) -> str:
        return f"\x1b[{code}m{text}\x1b[0m" if self.on else text


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lawlean", help="lawlean checkout (default: ../lawlean)")
    ap.add_argument("--ref", help="commit to pin instead of origin/main")
    ap.add_argument("--plain", action="store_true", help="line mode, no colours")
    ap.add_argument("--yes", action="store_true", help="do not ask (non-interactive)")
    ap.add_argument("--no-fetch", action="store_true", help="do not fetch origin first")
    ap.add_argument("--check", action="store_true", help="show the state only; exit 1 when the pin is behind")
    a = ap.parse_args()

    tui = sys.stdout.isatty() and sys.stdin.isatty() and not a.plain and not a.yes and not a.check
    if sys.stdout.isatty() and not a.plain and sys.platform == "win32":
        try:
            import os
            os.system("")  # enables ANSI escapes in the Windows console
        except Exception:
            pass
    st = Style(tui)

    repo = Path(a.lawlean).resolve() if a.lawlean else (REPO.parent / "lawlean")
    if not (repo / ".git").exists():
        print(f"not a lawlean checkout: {repo} (use --lawlean PATH)", file=sys.stderr)
        return 2
    if not a.no_fetch:
        git(repo, "fetch", "--quiet", "origin")

    pin = read_pin()
    target = git(repo, "rev-parse", "--verify", f"{a.ref}^{{commit}}") if a.ref else git(repo, "rev-parse", "--verify", "origin/main^{commit}")
    label = a.ref or "origin/main"

    def one(sha: str) -> str:
        return git(repo, "log", "-1", "--format=%h %cs %s", sha) if sha else "(none)"

    if tui:
        print("\x1b[2J\x1b[H", end="")
    print(st("1", "lawlean-viewer pin"))
    print(f"  current pin   {one(pin)}" + ("" if pin else "  (missing or malformed)"))
    print(f"  {label:<12}  {one(target)}")

    if pin == target:
        print(st("32", "The pin already points there. Nothing to do."))
        return 0

    commits: list[str] = []
    behind = False
    if pin:
        try:
            git(repo, "cat-file", "-e", f"{pin}^{{commit}}")
            ancestor = subprocess.run(["git", "-C", str(repo), "merge-base", "--is-ancestor", pin, target]).returncode == 0
        except SystemExit:
            ancestor = False
        if ancestor:
            commits = git(repo, "log", "--format=%h %cs %s", f"{pin}..{target}").splitlines()
        else:
            print(st("33", "  The current pin is not an ancestor of the target (rewind or unknown commit)."))
    shown = commits[:MAX_SHOWN]
    if commits:
        print(f"\n  {len(commits)} commit(s) between pin and target (newest first):")
        for line in shown:
            print("    " + line)
        if len(commits) > len(shown):
            print(f"    ... and {len(commits) - len(shown)} more")
    behind = bool(commits) or (pin != target)

    if a.check:
        return 1 if behind else 0
    if a.yes:
        ok = True
    elif tui:
        print(f"\n  Write {target[:12]} to {PIN.relative_to(REPO)}?  [y/N] ", end="", flush=True)
        ok = read_key() == "y"
        print()
    else:
        ok = input(f"\nWrite {target} to {PIN.relative_to(REPO)}? [y/N] ").strip().lower() == "y"
    if not ok:
        print("No change.")
        return 0
    PIN.parent.mkdir(parents=True, exist_ok=True)
    PIN.write_text(target + "\n", encoding="utf-8", newline="\n")
    print(st("32", f"Pin written: {target}"))
    print("Next: review, commit the file and push when you decide to deploy (this script does neither).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
