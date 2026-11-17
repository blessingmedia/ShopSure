"""Foreground-guarded ShopSure tap QA; never stores UI dumps in the repository."""
import argparse
from pathlib import Path
import re
import shlex
import subprocess
import sys
import xml.etree.ElementTree as ET

sys.stdout.reconfigure(encoding="utf-8")

def adb(*args):
    try:
        return subprocess.check_output(["adb", *args], timeout=25).decode("utf-8", errors="replace")
    except subprocess.TimeoutExpired:
        raise SystemExit("Paused: Android did not respond in time. No further input sent.")


def guard():
    focus = adb("shell", "dumpsys", "window")
    current = next((line for line in focus.splitlines() if "mCurrentFocus=" in line), "")
    allowed = ["host.exp.exponent/host.exp.exponent.experience.ExperienceActivity", "host.exp.exponent/expo.modules.imagepicker.ExpoCropImageActivity"]
    if args.picker:
        allowed = ["com.google.android.photopicker/com.android.photopicker.MainActivity"]
    if args.cancel_camera:
        if args.action != "back":
            raise SystemExit("Paused: external camera access is limited to cancelling it.")
        allowed = ["com.sec.android.app.camera/com.sec.android.app.camera.Camera"]
    if not any(activity in current for activity in allowed):
        raise SystemExit("Paused: ShopSure is not the foreground experience.")


def native_tree():
    # Android may report a failed dump with exit code zero. Never reuse an old
    # tree to choose tap coordinates or a field to clear.
    adb("shell", "rm", "-f", "/sdcard/shopsure-ui.xml")
    result = adb("shell", "uiautomator", "dump", "/sdcard/shopsure-ui.xml")
    if "dumped to:" not in result:
        raise SystemExit("Paused: Android could not provide a fresh UI tree. No input sent.")
    return ET.fromstring(adb("shell", "cat", "/sdcard/shopsure-ui.xml"))


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("action", choices=["tree", "tap", "capture", "swipe", "back", "type", "replace", "paste"])
parser.add_argument("value", nargs="?", default="")
parser.add_argument("--picker", action="store_true", help="Guard the Android picker explicitly opened by ShopSure, never another app.")
parser.add_argument("--cancel-camera", action="store_true", help="Only cancel the Samsung camera explicitly opened by ShopSure; never capture its view.")
parser.add_argument("--within", help="Scope a repeated control to the nearest container with this exact visible label.")
args = parser.parse_args()
guard()
if args.action in ("tree", "tap"):
    tree = native_tree()
    nodes = list(tree.iter("node"))
    if args.action == "tree":
        for node in nodes:
            text = node.get("text") or node.get("content-desc")
            if text:
                print(text, node.get("bounds"))
    else:
        matches = [n for n in nodes if args.value in (n.get("text"), n.get("content-desc")) and n.get("enabled") == "true"]
        # Ignore clipped one-pixel pages/labels at a scroll viewport edge.
        matches = [n for n in matches if (lambda b: b[2] - b[0] >= 16 and b[3] - b[1] >= 16)(list(map(int, re.findall(r"\d+", n.get("bounds")))))]
        if args.within:
            parents = {child: parent for parent in tree.iter() for child in parent}
            anchors = [n for n in nodes if args.within in (n.get("text"), n.get("content-desc"))]
            def center_y(node):
                bounds = list(map(int, re.findall(r"\d+", node.get("bounds"))))
                return (bounds[1] + bounds[3]) / 2
            scoped = []
            for match in matches:
                parent = match
                while parent is not None:
                    descendants = list(parent.iter("node"))
                    if any(args.within in (n.get("text"), n.get("content-desc")) for n in descendants):
                        # Android can flatten sibling Cards into one accessibility
                        # container. Resolve equal containers by the named item's
                        # visible position, rather than tapping the first sibling.
                        proximity = min(abs(center_y(match) - center_y(anchor)) for anchor in anchors)
                        scoped.append((len(descendants), proximity, match))
                        break
                    parent = parents.get(parent)
            matches = [match for _, _, match in sorted(scoped, key=lambda item: (item[0], item[1]))]
        if not matches:
            raise SystemExit("No enabled visible control matches: " + args.value)
        node = next((n for n in matches if n.get("clickable") == "true"), matches[0])
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
        guard()
        adb("shell", "input", "tap", str((x1+x2)//2), str((y1+y2)//2))
        print("Tapped", args.value, "within " + args.within if args.within else "", node.get("bounds"))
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
elif args.action == "paste":
    # Only after copying a fictional fixture through ShopSure's own control.
    # Never read the system clipboard or paste into an unverified surface.
    tree = native_tree()
    fields = [node for node in tree.iter("node") if node.get("focused") == "true" and node.get("class") == "android.widget.EditText"]
    if args.picker or args.cancel_camera or len(fields) != 1:
        raise SystemExit("Paused: paste requires one focused ShopSure text field.")
    guard()
    adb("shell", "input", "keyevent", "279")
elif args.action in ("type", "replace"):
    # Only use fictional QA data; call tap on the intended field first.
    if args.action == "replace":
        tree = native_tree()
        fields = [node for node in tree.iter("node") if node.get("focused") == "true" and node.get("class") == "android.widget.EditText"]
        if len(fields) != 1:
            raise SystemExit("Paused: no unique focused native field to replace.")
        guard()
        adb("shell", "input", "keyevent", "123", *(["67"] * len(fields[0].get("text", ""))))
    guard()
    if args.value:
        # ADB joins shell arguments for Android's shell. Quote the input there
        # so punctuation is entered literally rather than treated as shell code.
        adb("shell", "input", "text", shlex.quote(args.value.replace(" ", "%s")))
