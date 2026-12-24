"""Verify and install the published pegging policy shard ZIP."""

from gzip import GzipFile
import hashlib
from http.client import HTTPConnection, HTTPException
from io import BytesIO
import json
from os import environ
from os.path import lexists
from pathlib import Path
import re
from shutil import rmtree
from sys import argv
from tempfile import TemporaryDirectory, mkdtemp
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from zipfile import ZipFile

TAG = "pegging-policy-shards"
RELEASE_URL = (
    "https://api.github.com/repos/markafitzgerald1/simulate-cribbage-games"
    f"/releases/tags/{TAG}"
)
SOURCE = Path(__file__).resolve().parents[1] / "src"
OUTPUT = SOURCE / "public" / TAG
PIN = SOURCE / "policy-shards.json"
PRODUCTION_URL = "https://markafitzgerald1.github.io/cribbage-trainer"
STAGING_PREFIX = f".{TAG}-"
DIGEST = r"[0-9a-f]{64}"
ASSET_NAME = rf"{TAG}-({DIGEST})(?:-[1-9][0-9]*)?\.zip"
# A capped cost would read as an exact one, so an index that names a cap is refused.
V2_SCALE = {"values_per_point": 100, "no_value": 65535, "value_cap": None}
# Each index schema with its files' magic and the scale it must declare.
SCHEMAS = {f"{TAG}.v1": (b"CPS1", {}), f"{TAG}.v2": (b"CPS2", V2_SCALE)}
SHARD_PATH = r"(pone|dealer)/[A2-9TJQK](?:_[A2-9TJQK]){3}\.bin\.gz"
INDEX_NAME = "shards.json"


def require_https(url):
    if not isinstance(url, str) or (parts := urlsplit(url)).scheme != "https" or not parts.hostname:
        raise ValueError("Policy downloads require HTTPS")
    request = Request(url)
    if request.type != "https" or not request.host:
        raise ValueError("Policy downloads require a valid HTTPS URL")
    try:
        connection = HTTPConnection(request.host)
        connection.putrequest("GET", request.selector, skip_host=True)  # Buffers without connecting.
        connection.putheader("Host", request.host)
    except (HTTPException, UnicodeError) as error:
        raise ValueError(f"Invalid HTTPS policy URL: {error}") from error
    if not 0 <= connection.port <= 65535:
        raise ValueError("Invalid HTTPS policy URL port")


class HTTPSRedirectHandler(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, new_url):
        require_https(new_url)
        return super().redirect_request(req, fp, code, msg, headers, new_url)


def download(url):
    require_https(url)
    with build_opener(HTTPSRedirectHandler()).open(url, timeout=60) as response:
        return response.read()


def check_digest(data, digest, name):
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"{name} SHA-256 mismatch")


def gzip_start(data, length):
    try:
        return GzipFile(fileobj=BytesIO(data)).read(length)
    except (EOFError, OSError):
        return None


def verified_files(read, names, index_digest):
    index_bytes = read(INDEX_NAME)
    check_digest(index_bytes, index_digest, INDEX_NAME)
    index = json.loads(index_bytes)
    magic, scale = SCHEMAS.get(index["schema"], (None, {}))
    if (
        magic is None
        or any(index.get(name) != value for name, value in scale.items())
        or index["probability_denominator"] != 1000
        or not isinstance(index["shards"], list)
        or not index["shards"]
    ):
        raise ValueError("Expected a nonempty pegging-policy-shards v1 or v2 index")

    files = {INDEX_NAME: index_bytes}
    for shard in index["shards"]:
        name = shard["file"]
        if not re.fullmatch(SHARD_PATH, name) or name in files:
            raise ValueError(f"Invalid or duplicate shard path: {name}")
        data = read(name)
        check_digest(data, shard["sha256"], name)
        if len(data) != shard["bytes"]:
            raise ValueError(f"{name} byte count mismatch")
        if gzip_start(data, len(magic)) != magic:
            raise ValueError(f"{name} is not the version its index names")
        files[name] = data

    if sorted(names) != sorted(files):
        raise ValueError("Policy files do not match the shard index")
    return files


def install(files, output, staging_root):
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = Path(mkdtemp(dir=staging_root, prefix=STAGING_PREFIX))
    staging = temporary / "incoming"
    previous = temporary / "previous"
    installed = False
    try:
        for name, data in files.items():
            destination = staging / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)

        if lexists(output):
            output.rename(previous)
        staging.rename(output)
        installed = True
    except BaseException:
        if lexists(previous) and not lexists(output):
            previous.rename(output)
        raise
    finally:
        # Keep the backup available if the swap and its rollback both fail.
        if installed or not lexists(previous):
            rmtree(temporary)


def release_pin():
    release = json.loads(download(RELEASE_URL))
    index_pins = re.findall(rf"^shards\.json SHA-256: ({DIGEST})\r?$", release["body"], re.MULTILINE)
    if release["draft"] or release["prerelease"] or len(index_pins) != 1:
        raise ValueError("Expected the published policy ZIP and one index checksum")

    current = re.fullmatch(
        rf"Current ZIP: \[({ASSET_NAME})\]\(([^\s()]+)\)",
        release["body"].partition("\n")[0].rstrip("\r"),
    )
    if current is None:
        raise ValueError("Expected Current ZIP on the first release notes line")
    name, digest, url = current.groups()
    assets = [
        asset for asset in release["assets"]
        if asset["name"] == name and asset["browser_download_url"] == url
        and asset["state"] == "uploaded"
    ]
    if len(assets) != 1:
        raise ValueError("Current ZIP must match exactly one uploaded asset")
    if assets[0]["digest"] != f"sha256:{digest}":
        raise ValueError("GitHub's policy ZIP SHA-256 must match its filename")
    return {"url": url, "zip_sha256": digest, "index_sha256": index_pins[0]}


def validate_pin(pin):
    if not isinstance(pin, dict):
        raise ValueError("Expected a policy pin object")
    require_https(pin.get("url"))
    for field in ("index_sha256", "zip_sha256"):
        digest = pin.get(field)
        if not isinstance(digest, str) or not re.fullmatch(DIGEST, digest):
            raise ValueError(f"Invalid policy pin SHA-256: {field}")


def install_pin(pin, output, reuse=False):
    index_digest = pin["index_sha256"]
    target = output / index_digest
    if reuse:
        try:
            names = (
                path.relative_to(target).as_posix()
                for path in target.rglob("*") if not path.is_dir()
            )
            files = verified_files(
                lambda name: (target / name).read_bytes(), names, index_digest
            )
            print(f"Verified {len(files) - 1} installed policy shards in {target}")
            return len(files) - 1
        except (OSError, ValueError):
            pass
    zip_bytes = download(pin["url"])
    check_digest(zip_bytes, pin["zip_sha256"], "Policy ZIP")
    with ZipFile(BytesIO(zip_bytes)) as archive:
        files = verified_files(archive.read, archive.namelist(), index_digest)
    install(files, target, output.parent.parent)
    print(f"Installed {len(files) - 1} verified policy shards in {target}")
    return len(files) - 1


def update(output=OUTPUT, pin_path=PIN):
    pin = release_pin()
    validate_pin(pin)
    previous_versions = list(output.glob("*"))
    count = install_pin(pin, output)
    with TemporaryDirectory(dir=pin_path.parent, prefix=STAGING_PREFIX) as directory:
        staged_pin = Path(directory) / pin_path.name
        staged_pin.write_text(json.dumps(pin, indent=2) + "\n", encoding="utf-8")
        staged_pin.replace(pin_path)
    for previous in previous_versions:
        if previous.name == pin["index_sha256"] or not re.fullmatch(DIGEST, previous.name):
            continue
        if not previous.is_symlink() and previous.is_dir():
            rmtree(previous)
    return count


def shared_preview_url(index_digest):
    url = f"{PRODUCTION_URL}{policy_path(index_digest)}"
    try:
        check_digest(download(url + INDEX_NAME), index_digest, INDEX_NAME)
    except (HTTPException, OSError, ValueError):
        return None
    return urlsplit(url).path


def policy_path(index_digest):
    return f"/{TAG}/{index_digest}/"


def read_pin(pin_path):
    try:
        pin = json.loads(pin_path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None
    validate_pin(pin)
    return pin


def verify_preview(checkout, preview):
    if preview.is_absolute() or ".." in preview.parts:
        raise ValueError(
            "Preview directory must be relative to the Pages checkout without parent segments"
        )
    pin = read_pin(PIN)
    if pin is None:
        return
    index_digest = pin["index_sha256"]
    shared_url = environ.get("VITE_POLICY_SHARDS_URL")
    checkout = checkout.resolve()
    served_root = checkout / preview
    if shared_url is not None:
        expected_url = urlsplit(PRODUCTION_URL).path + policy_path(index_digest)
        if shared_url != expected_url:
            raise ValueError(f"Expected shared policy URL {expected_url}, got {shared_url!r}")
        served_root = checkout
    target = served_root / TAG / index_digest

    def read_file(name):
        file = target / name
        if file.resolve() != file or not file.is_file():
            raise ValueError(f"Missing regular policy file: {file.relative_to(checkout)}")
        return file.read_bytes()

    names = (file.relative_to(target).as_posix() for file in target.rglob("*") if not file.is_dir())
    verified_files(read_file, names, index_digest)


def install_pinned(output=OUTPUT, pin_path=PIN, preview=False):
    pin = read_pin(pin_path)
    if pin is None:
        print("No pegging policy pin; skipping shard install")
        return
    if preview and (url := shared_preview_url(pin["index_sha256"])):
        with Path(environ["GITHUB_ENV"]).open("a", encoding="utf-8") as destination:
            destination.write(f"VITE_POLICY_SHARDS_URL={url}\n")
        print(f"Reusing production policy shards at {url}")
        return
    install_pin(pin, output, reuse=True)


if __name__ == "__main__":
    if len(argv) == 1:
        update()
    elif argv[1:] in (["--pinned"], ["--pinned", "--preview"]):
        install_pinned(preview="--preview" in argv)
    elif len(argv) == 4 and argv[1] == "--verify-preview":
        try:
            verify_preview(Path(argv[2]), Path(argv[3]))
        except (OSError, ValueError, KeyError, TypeError) as error:
            raise SystemExit(f"Refusing to publish preview: {error}") from error
    else:
        raise SystemExit(
            "Usage: updatePolicyShards.py [--pinned [--preview] | --verify-preview CHECKOUT PR_DIR]"
        )
