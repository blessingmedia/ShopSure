"""Foreground-guarded ShopSure tap QA; never stores UI dumps in the repository."""
import argparse
from pathlib import Path
import re
import subprocess
import sys
import xml.etree.ElementTree as ET

sys.stdout.reconfigure(encoding="utf-8")

def adb(*args):
    return subprocess.check_output(["adb", *args]).decode("utf-8", errors="replace")


def guard():
    focus = adb("shell", "dumpsys", "window")
    current = next((line for line in focus.splitlines() if "mCurrentFocus=" in line), "")
    allowed = ["host.exp.exponent/host.exp.exponent.experience.ExperienceActivity", "host.exp.exponent/expo.modules.imagepicker.ExpoCropImageActivity"]
    if args.picker:
        allowed = ["com.google.android.photopicker/com.android.photopicker.MainActivity"]
    if not any(activity in current for activity in allowed):
        raise SystemExit("Paused: ShopSure is not the foreground experience.")


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("action", choices=["tree", "tap", "capture", "swipe", "back", "type"])
parser.add_argument("value", nargs="?", default="")
parser.add_argument("--picker", action="store_true", help="Guard the Android picker explicitly opened by ShopSure, never another app.")
args = parser.parse_args()
guard()
if args.action in ("tree", "tap"):
    adb("shell", "uiautomator", "dump", "/sdcard/shopsure-ui.xml")
    tree = ET.fromstring(adb("shell", "cat", "/sdcard/shopsure-ui.xml"))
    nodes = list(tree.iter("node"))
    if args.action == "tree":
        for node in nodes:
            text = node.get("text") or node.get("content-desc")
            if text:
                print(text, node.get("bounds"))
    else:
        matches = [n for n in nodes if args.value in (n.get("text"), n.get("content-desc")) and n.get("enabled") == "true"]
        if not matches:
            raise SystemExit("No enabled visible control matches: " + args.value)
        node = next((n for n in matches if n.get("clickable") == "true"), matches[0])
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
        guard()
        adb("shell", "input", "tap", str((x1+x2)//2), str((y1+y2)//2))
elif args.action == "capture":
    path = Path(args.value)
    path.parent.mkdir(parents=True, exist_ok=True)
    adb("shell", "screencap", "-p", "/sdcard/shopsure-audit.png")
    adb("pull", "/sdcard/shopsure-audit.png", str(path))
    print(path)
elif args.action == "swipe":
    adb("shell", "input", "swipe", *(args.value.split(",") if args.value else ["540", "1900", "540", "850", "350"]))
elif args.action == "back":
    adb("shell", "input", "keyevent", "4")
elif args.action == "type":
    # Only use fictional QA data; call tap on the intended field first.
    adb("shell", "input", "text", args.value.replace(" ", "%s"))
