"""Compile the existing SDK's UIAutomator regression; never install an app or reset data."""
import argparse
from pathlib import Path
import os
import re
import shutil
import subprocess
import sys
import tempfile
import uuid

sys.stdout.reconfigure(encoding="utf-8")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--build-only", action="store_true")
args = parser.parse_args()


def run(command, timeout=30):
    return subprocess.run(command, check=True, timeout=timeout, capture_output=True, text=True)


sdk = Path(os.environ.get("ANDROID_SDK_ROOT") or os.environ.get("ANDROID_HOME") or Path(os.environ["LOCALAPPDATA"]) / "Android/Sdk")
platform = max((p.parent for p in sdk.glob("platforms/android-*/uiautomator.jar")), key=lambda p: int(p.name.split("-")[-1]))
d8 = max(sdk.glob("build-tools/*/lib/d8.jar"), key=lambda p: tuple(map(int, p.parents[1].name.split("."))))
javac = shutil.which("javac")
if not javac:
    raise SystemExit("Existing JDK javac is required; nothing was installed.")
jdk = Path(javac).parent
work = Path(tempfile.mkdtemp(prefix="shopsure-pinch-qa-"))
classes, dex = work / "classes", work / "dex"
classes.mkdir()
dex.mkdir()
classpath = os.pathsep.join(str(p) for p in [platform / "android.jar", platform / "uiautomator.jar", platform / "optional/*"])
source = Path(__file__).with_name("ShopSurePinchQa.java").resolve()
run([javac, "-source", "8", "-target", "8", "-cp", classpath, "-d", str(classes), str(source)])
run([str(jdk / "jar.exe"), "cf", str(work / "classes.jar"), "-C", str(classes), "."])
libraries = [platform / "android.jar", platform / "uiautomator.jar", *platform.glob("optional/*.jar")]
library_args = [value for library in libraries for value in ["--lib", str(library)]]
run([str(jdk / "java.exe"), "-cp", str(d8), "com.android.tools.r8.D8", "--min-api", "26", *library_args, "--output", str(dex), str(work / "classes.jar")])
artifact = work / "shopsure-pinch-qa.jar"
run([str(jdk / "jar.exe"), "cf", str(artifact), "-C", str(dex), "classes.dex"])
print("Compiled QA helper outside the repository:", artifact)
if args.build_only:
    raise SystemExit(0)

focus = run(["adb", "shell", "dumpsys", "window"]).stdout
current = next((line for line in focus.splitlines() if "mCurrentFocus=" in line), "")
if "host.exp.exponent/host.exp.exponent.experience.ExperienceActivity" not in current:
    raise SystemExit("Paused: ShopSure is not foreground. No gesture was sent.")
prefix = "shopsure-pinch-" + uuid.uuid4().hex[:12]
run(["adb", "push", str(artifact), "/data/local/tmp/shopsure-pinch-qa.jar"])
# Android 17's legacy verbose reporter references removed android.test classes.
# Simple reporting executes the same SDK gesture test without that reporter.
result = run(["adb", "shell", "uiautomator", "runtest", "/data/local/tmp/shopsure-pinch-qa.jar", "-c", "shopsure.qa.ShopSurePinchQa", "-e", "capturePrefix", prefix, "-s"], timeout=60)
print(result.stdout)
passed = (
    bool(re.search(r"\bOK\s*\(1 test\)", result.stdout))
    and "ShopSure physical pinch:" in result.stdout
    and not re.search(r"FAILURES!!!|aborted|Exception|shortMsg=", result.stdout)
)
output = Path(__file__).resolve().parents[3] / "docs/verification/native-customer/after"
output.mkdir(parents=True, exist_ok=True)
for suffix in ["before", "out", "pan-left", "pan-right", "in"]:
    target = output / (f"pinch-device-{suffix}.png" if passed else f"pinch-failed-{suffix}.png")
    pulled = subprocess.run(["adb", "pull", f"/sdcard/{prefix}-{suffix}.png", str(target)], capture_output=True, text=True, timeout=15)
    if pulled.returncode == 0:
        print("Captured:", target)
raise SystemExit(0 if passed else 1)
