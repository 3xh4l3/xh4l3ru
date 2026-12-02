#!/usr/bin/env python3
"""Install the latest verified static build from a GitHub release."""

import fcntl
import hashlib
import http.client
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile


MAX_FILES = 4096
MAX_BYTES = 256 * 1024 * 1024
MAX_ARCHIVE_BYTES = 128 * 1024 * 1024
VERSION = "site-version.txt"
ASSET_NAME = "site.tar.gz"
TAG = "site-build"


def unpack(stream, destination):
    total_size = 0
    with tarfile.open(fileobj=stream, mode="r|gz") as archive:
        for index, member in enumerate(archive):
            path = PurePosixPath(member.name)
            total_size += member.size
            if index >= MAX_FILES or member.size < 0 or total_size > MAX_BYTES:
                raise ValueError("Site bundle exceeds deployment limits")
            if path.is_absolute() or any(part.startswith(".") for part in path.parts):
                raise ValueError("Unexpected path in site bundle")
            target = destination.joinpath(*path.parts)
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
            elif member.isfile() and path.parts:
                target.parent.mkdir(parents=True, exist_ok=True)
                with archive.extractfile(member) as source, target.open("xb") as output:
                    shutil.copyfileobj(source, output)
            else:
                raise ValueError("Site bundle must contain only directories and regular files")


def download(url, output, accept="application/vnd.github+json"):
    subprocess.run(
        [
            "curl", "-q", "--fail", "--silent", "--show-error", "--location",
            "--header", "Accept: " + accept,
            "--proto", "=https", "--proto-redir", "=https", "--max-redirs", "4",
            "--connect-timeout", "10", "--max-time", "75",
            "--max-filesize", str(MAX_ARCHIVE_BYTES),
            # Keep resolver settings for this updater independent of the host.
            "--doh-url", "https://cloudflare-dns.com/dns-query",
            "--resolve", "cloudflare-dns.com:443:1.1.1.1",
            "--output", str(output), url,
        ],
        check=True,
    )


def current_release(repository, work):
    metadata = work / "release.json"
    download(f"https://api.github.com/repos/{repository}/releases/tags/{TAG}", metadata)
    release = json.loads(metadata.read_bytes())
    for item in release["assets"]:
        if item["name"] == ASSET_NAME and item["state"] == "uploaded":
            revision = item.get("label") or ""
            digest = item.get("digest") or ""
            size = item["size"]
            asset_id = item["id"]
            if not (re.fullmatch(r"[a-f0-9]{40}", revision)
                    and re.fullmatch(r"sha256:[a-f0-9]{64}", digest)
                    and 0 < size <= MAX_ARCHIVE_BYTES
                    and isinstance(asset_id, int) and asset_id > 0):
                raise ValueError("Invalid production build metadata from GitHub")
            return revision, digest, size, asset_id
    raise ValueError("The production build is unavailable")


def read_revision(path):
    if path.is_file():
        with path.open("rb") as marker:
            return marker.read(64)


def sync_site(source, target):
    subprocess.run(
        [
            "rsync", "-rltp", "--delay-updates", "--delete-delay",
            "--exclude=/" + VERSION, "--", str(source) + "/", str(target) + "/",
        ],
        check=True,
    )
    revision = read_revision(source / VERSION)
    if revision is not None:
        with tempfile.NamedTemporaryFile(dir=target, prefix=".site-version-", delete=False) as latest:
            path = Path(latest.name)
            try:
                latest.write(revision)
                latest.close()
                path.chmod(0o644)
                path.replace(target / VERSION)
            finally:
                path.unlink(missing_ok=True)
    else:
        (target / VERSION).unlink(missing_ok=True)


def verify(host, revision):
    connection = http.client.HTTPConnection("127.0.0.1", timeout=5)
    try:
        connection.request("GET", "/" + VERSION, headers={"Host": host})
        response = connection.getresponse()
        if response.status != 200 or response.read(64) != revision:
            raise RuntimeError("Nginx did not serve the new revision")
        connection.request("HEAD", "/", headers={"Host": host})
        response = connection.getresponse()
        if response.status != 200 or not response.getheader("Content-Type", "").startswith("text/html"):
            raise RuntimeError("Nginx could not serve the new home page")
    finally:
        connection.close()


def deploy(repository, host, target, state):
    backup = state / "previous"
    pending = state / "pending"
    with (state / "deploy.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if pending.exists():
            sync_site(backup, target)
            pending.unlink()
            print("Restored the previous build after an interrupted deployment")

        with tempfile.TemporaryDirectory(dir=state) as directory:
            work = Path(directory)
            sha, digest, size, asset_id = current_release(repository, work)
            revision = (sha + "\n").encode()
            if read_revision(target / VERSION) == revision:
                return

            archive = work / ASSET_NAME
            download(
                f"https://api.github.com/repos/{repository}/releases/assets/{asset_id}",
                archive,
                "application/octet-stream",
            )
            checksum = hashlib.sha256()
            with archive.open("rb") as stream:
                for block in iter(lambda: stream.read(1024 * 1024), b""):
                    checksum.update(block)
            if archive.stat().st_size != size or "sha256:" + checksum.hexdigest() != digest:
                raise ValueError("Build archive does not match GitHub's SHA-256 digest")

            stage = work / "site"
            stage.mkdir()
            with archive.open("rb") as stream:
                unpack(stream, stage)
            home = stage / "index.html"
            if not home.is_file() or not home.stat().st_size or read_revision(stage / VERSION) != revision:
                raise ValueError("Build archive is incomplete or does not match the advertised revision")

            snapshot = shutil.copytree(target, work / "before")
            if backup.exists():
                shutil.rmtree(backup)
            snapshot.rename(backup)
            pending.write_text(sha + "\n")
            try:
                sync_site(stage, target)
                verify(host, revision)
            except Exception:
                sync_site(backup, target)
                pending.unlink()
                raise
            pending.unlink()
            print(f"Published {sha}")


if __name__ == "__main__":
    os.umask(0o022)
    try:
        repository, host, target, state = sys.argv[1:]
        deploy(repository, host, Path(target), Path(state))
    except (OSError, ValueError, RuntimeError, tarfile.TarError, http.client.HTTPException,
            subprocess.CalledProcessError) as error:
        sys.exit(f"Deploy failed: {error}")
