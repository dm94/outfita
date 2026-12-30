"""Verify Outfita's unsigned or signed release artifacts, from the repository root.

python3 scripts/verify-android-release.py android/app/build/outputs/apk/release/app-release-unsigned.apk android/app/build/outputs/bundle/release/app-release.aab

Requires Python 3.10+, Java 17 and ANDROID_HOME with Build Tools 36.0.0.
For offline use set BUNDLETOOL_JAR to Google's bundletool-all-1.18.3.jar.
Run on a 16 KB device as well to check runtime behavior.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import tempfile
import urllib.request
import xml.etree.ElementTree as ET
import zipfile


PAGE_SIZE = 16384
MACHINES = {"arm64-v8a": 183, "x86_64": 62}
PERMISSIONS = {
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.ACCESS_COARSE_LOCATION",
    "com.outfita.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION",
}
BUNDLETOOL_URL = "https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar"
BUNDLETOOL_SHA256 = "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def bundletool(directory):
    jar = os.environ.get("BUNDLETOOL_JAR")
    if not jar:
        jar = Path(directory) / "bundletool.jar"
        with urllib.request.urlopen(BUNDLETOOL_URL, timeout=60) as response:
            jar.write_bytes(response.read())
    digest = hashlib.sha256(Path(jar).read_bytes()).hexdigest()
    require(digest == BUNDLETOOL_SHA256, "Unexpected bundletool SHA-256")
    return ["java", "-jar", jar]


def sdk_tool(tool):
    home = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    require(home, "Set ANDROID_HOME to the Android SDK directory")
    return Path(home) / "build-tools" / "36.0.0" / (tool + (".exe" if os.name == "nt" else ""))


def output(*args):
    return subprocess.check_output(args, encoding="utf-8")


def apk_info(path):
    subprocess.run([sdk_tool("zipalign"), "-c", "-P", "16", "4", path], check=True)
    print("APK passed 16 KB ZIP alignment")
    badging = output(sdk_tool("aapt2"), "dump", "badging", path)
    require("application-debuggable" not in badging, "APK is debuggable")
    package = dict(re.findall(r"(\w+)='([^']*)'", badging.splitlines()[0]))
    sdk = dict(re.findall(r"^(\w+):'(\d+)'", badging, re.M))
    permissions = set(re.findall(r"^uses-permission[^:]*: name='([^']+)'", badging, re.M))
    return (
        package["name"], package["versionName"], package["versionCode"],
        sdk.get("minSdkVersion", sdk.get("sdkVersion")), sdk["targetSdkVersion"], permissions,
    )


def bundle_info(path, tool):
    # Play aligns the APKs generated from the AAB, not the AAB's own ZIP entries.
    bundle = f"--bundle={path}"
    subprocess.run([*tool, "validate", bundle], stdout=subprocess.DEVNULL, check=True)
    config = json.loads(output(*tool, "dump", "config", bundle))
    native = config["optimizations"]["uncompressNativeLibraries"]
    require(native.get("alignment") == "PAGE_ALIGNMENT_16K", f"Unexpected AAB alignment: {native}")
    print("BundleConfig requests 16 KB ZIP alignment")
    manifest = ET.fromstring(output(*tool, "dump", "manifest", bundle))
    android = "{http://schemas.android.com/apk/res/android}"
    sdk = manifest.find("uses-sdk")
    require(sdk is not None, "Missing uses-sdk in AAB")
    application = manifest.find("application")
    require(application is not None and application.get(android + "debuggable") != "true",
            "Missing application or debuggable AAB")
    permissions = {node.attrib[android + "name"] for node in manifest if node.tag.startswith("uses-permission")}
    return (
        manifest.attrib["package"], manifest.attrib[android + "versionName"],
        manifest.attrib[android + "versionCode"], sdk.attrib[android + "minSdkVersion"],
        sdk.attrib[android + "targetSdkVersion"], permissions,
    )


def check_elf(data, name, abi):
    # ELF64 little-endian. Check each PT_LOAD, including its file-to-memory offset.
    require(data[:6] == b"\x7fELF\x02\x01", f"{name}: expected little-endian ELF64")
    machine, = struct.unpack_from("<H", data, 18)
    require(MACHINES.get(abi) == machine, f"{name}: unexpected architecture")
    start, = struct.unpack_from("<Q", data, 32)
    size, count = struct.unpack_from("<HH", data, 54)
    header = struct.Struct("<IIQQQQQQ")
    require(size == header.size, f"{name}: unexpected program header size")
    loads = 0
    for i in range(count):
        kind, flags, offset, address, _, _, _, alignment = header.unpack_from(data, start + size * i)
        if kind == 1:
            require(alignment >= PAGE_SIZE and alignment & (alignment - 1) == 0
                    and (address - offset) % alignment == 0,
                    f"{name}: PT_LOAD {i} is not 16 KB compatible (alignment {alignment})")
            loads += 1
    require(loads, f"{name}: no PT_LOAD segments")
    return loads


def check_archive(path):
    prefix = "base/" if path.suffix == ".aab" else ""
    libraries = set()
    segments = 0
    with zipfile.ZipFile(path) as archive:
        require(archive.getinfo(prefix + "assets/index.android.bundle").file_size, "Empty JS bundle")
        for item in archive.infolist():
            if not item.filename.endswith(".so"):
                continue
            name = item.filename.removeprefix(prefix)
            require(name.startswith("lib/") and name not in libraries, f"Unexpected entry: {name}")
            segments += check_elf(archive.read(item), name, name.split("/")[1])
            libraries.add(name)
    require({name.split("/")[1] for name in libraries} == MACHINES.keys(), "Expected arm64-v8a and x86_64")
    print(f"{path.name}: {len(libraries)} libraries, {segments} aligned ELF load segments")
    return libraries


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("artifacts", nargs="+", type=Path)
    args = parser.parse_args()
    gradle = (Path(__file__).resolve().parents[1] / "android/app/build.gradle").read_text(encoding="utf-8")
    version = re.search(r'^\s*versionName "([^"]+)"', gradle, re.M)[1]
    code = re.search(r"^\s*versionCode (\d+)", gradle, re.M)[1]
    expected = ("com.outfita", version, code, "24", "36")
    previous = None
    for path in args.artifacts:
        require(path.suffix in (".apk", ".aab"), f"Expected an APK or AAB: {path}")
        libraries = check_archive(path)
        require(previous is None or libraries == previous, "APK/AAB native library lists differ")
        previous = libraries
        if path.suffix == ".apk":
            info = apk_info(path)
        else:
            with tempfile.TemporaryDirectory() as directory:
                info = bundle_info(path, bundletool(directory))
        require(info[:5] == expected, f"Expected {expected}, found {info[:5]}")
        require("android.permission.INTERNET" in info[5], "Missing INTERNET permission")
        require(info[5] <= PERMISSIONS, f"Unexpected permissions: {sorted(info[5] - PERMISSIONS)}")
        print(f"{path.name}: {version} ({code}), SDK 24/36 and permissions verified")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, zipfile.BadZipFile, struct.error, subprocess.CalledProcessError) as error:
        sys.exit(f"Release verification failed: {error}")
