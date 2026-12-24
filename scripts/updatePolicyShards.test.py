"""Exercise the rolling policy release updater with a synthetic ZIP."""

from gzip import compress
from hashlib import sha256
from http.client import BadStatusLine, IncompleteRead
from io import BytesIO
import json
from os import environ
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request
from zipfile import ZipFile

from updatePolicyShards import (
    HTTPSRedirectHandler, PIN, PRODUCTION_URL, RELEASE_URL, STAGING_PREFIX, TAG,
    download, install_pinned, update, validate_pin, verify_preview,
)

PONE = "pone/A_2_3_4.bin.gz"
DEALER = "dealer/5_6_7_8.bin.gz"
SHARDS = {PONE: compress(b"CPS1 pone"), DEALER: compress(b"CPS1 dealer")}
SHARDS_2 = {PONE: compress(b"CPS2 pone"), DEALER: compress(b"CPS2 dealer")}
VERSION_2 = {
    "schema": "pegging-policy-shards.v2", "values_per_point": 100, "no_value": 65535,
}
REPOSITORY_URL = "https://github.com/markafitzgerald1/simulate-cribbage-games"


def digest(data):
    return sha256(data).hexdigest()


def fixture(*, bad_shard=False, extra_member=False, shards=SHARDS, change_index=None):
    index_data = {
        "schema": "pegging-policy-shards.v1",
        "probability_denominator": 1000,
        "shards": [
            {"file": name, "bytes": len(data), "sha256": digest(data)}
            for name, data in shards.items()
        ],
    }
    if change_index is not None:
        change_index(index_data)
    index = json.dumps(index_data, indent=2).encode() + b"\n"
    files = {"shards.json": index, **shards}
    if bad_shard:
        files[DEALER] = bytes(len(SHARDS[DEALER]))
    if extra_member:
        files["unexpected.bin"] = b"extra"
    buffer = BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    return index, buffer.getvalue()


def release(zip_bytes, index, suffix=""):
    asset = f"{TAG}-{digest(zip_bytes)}{suffix}.zip"
    url = f"{REPOSITORY_URL}/releases/download/{TAG}/{asset}"
    return {
        "draft": False,
        "prerelease": False,
        "body": (
            f"Current ZIP: [{asset}]({url})\n\n"
            f"Source export run: [46087776196]({REPOSITORY_URL}/actions/runs/46087776196)\n\n"
            f"shards.json SHA-256: {digest(index)}"
        ),
        "assets": [
            {
                "name": asset,
                "browser_download_url": url,
                "digest": f"sha256:{digest(zip_bytes)}",
                "state": "uploaded",
            }
        ],
    }


class PolicyUpdaterTest(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.output = self.root / "public" / TAG
        self.pin = self.root / "policy-shards.json"
        index, _ = fixture()
        self.target = self.output / digest(index)
        self.target.mkdir(parents=True)
        self.previous = self.target / "previous.bin"
        self.previous.write_bytes(b"previous set")

    def run_update(self, info, archive):
        responses = {RELEASE_URL: json.dumps(info).encode()}
        responses[info["body"].split("(", 1)[1].split(")", 1)[0]] = archive
        with patch("updatePolicyShards.download", side_effect=responses.__getitem__):
            return update(self.output, self.pin)

    def write_pin(self, index, archive):
        asset = release(archive, index)["assets"][0]
        pin = {
            "url": asset["browser_download_url"],
            "zip_sha256": digest(archive),
            "index_sha256": digest(index),
        }
        self.pin.write_text(json.dumps(pin), encoding="utf-8")
        return pin

    def test_installs_exact_published_bytes_and_replaces_previous_set(self):
        index, archive = fixture()
        current = release(archive, index, suffix="-2")
        current["assets"].insert(0, release(b"older ZIP", index)["assets"][0])
        self.pin.write_text('{"url": "old pin"}', encoding="utf-8")
        self.assertEqual(self.run_update(current, archive), 2)
        self.assertFalse(self.previous.exists())
        for name, data in {"shards.json": index, **SHARDS}.items():
            self.assertEqual((self.target / name).read_bytes(), data)
        self.assertEqual(json.loads(self.pin.read_text(encoding="utf-8")), {
            "url": current["assets"][1]["browser_download_url"],
            "zip_sha256": digest(archive),
            "index_sha256": digest(index),
        })

    def test_refresh_removes_old_digest_only_after_replacing_the_pin(self):
        old_pin = self.write_pin(*fixture())
        unrelated = self.output / "unrelated"
        unrelated.mkdir()
        index, archive = fixture(shards={PONE: compress(b"CPS1 new pone")})
        current = release(archive, index)
        replace = Path.replace

        def refuse_pin_replacement(source, destination):
            if destination == self.pin:
                raise OSError("Cannot replace pin")
            return replace(source, destination)

        with patch.object(Path, "replace", refuse_pin_replacement):
            with self.assertRaisesRegex(OSError, "Cannot replace pin"):
                self.run_update(current, archive)
        self.assertEqual(json.loads(self.pin.read_text(encoding="utf-8")), old_pin)
        self.assertTrue(self.previous.is_file())

        self.assertEqual(self.run_update(current, archive), 1)
        self.assertEqual(set(self.output.iterdir()), {unrelated, self.output / digest(index)})
        self.assertEqual(json.loads(self.pin.read_text(encoding="utf-8"))["index_sha256"], digest(index))

    def test_rejects_wrong_zip_digest(self):
        index, archive = fixture()
        with self.assertRaisesRegex(ValueError, "ZIP|zip"):
            self.run_update(release(b"other ZIP", index), archive)

    def test_rejects_wrong_index_digest(self):
        index, archive = fixture()
        with self.assertRaisesRegex(ValueError, "shards.json SHA-256 mismatch"):
            self.run_update(release(archive, index + b" "), archive)

    def test_rejects_wrong_second_shard_digest_before_any_install(self):
        index, archive = fixture(bad_shard=True)
        old_pin = self.write_pin(*fixture())
        with self.assertRaisesRegex(ValueError, "dealer/5_6_7_8"):
            self.run_update(release(archive, index), archive)
        self.assertEqual(list(self.target.iterdir()), [self.previous])
        self.assertEqual(self.previous.read_bytes(), b"previous set")
        self.assertEqual(json.loads(self.pin.read_text(encoding="utf-8")), old_pin)

    def test_rejects_unlisted_zip_member(self):
        index, archive = fixture(extra_member=True)
        with self.assertRaisesRegex(ValueError, "files do not match"):
            self.run_update(release(archive, index), archive)

    def test_rejects_non_https_asset_before_reading_it(self):
        index, archive = fixture()
        info = release(archive, index)
        local_zip = self.output.parent / "policy.zip"
        local_zip.write_bytes(archive)
        info["body"] = info["body"].replace(
            info["assets"][0]["browser_download_url"], local_zip.as_uri()
        )
        info["assets"][0]["browser_download_url"] = local_zip.as_uri()

        def fetch(url):
            return json.dumps(info).encode() if url == RELEASE_URL else download(url)

        with patch("updatePolicyShards.download", side_effect=fetch):
            with self.assertRaisesRegex(ValueError, "HTTPS"):
                update(self.output, self.pin)
        self.assertEqual(list(self.target.iterdir()), [self.previous])

    def test_redirect_requires_https(self):
        handler = HTTPSRedirectHandler()
        request = Request("https://example.com/policy.zip")
        for url in ("http://example.com/asset.zip", "ftp://example.com/asset.zip"):
            with self.subTest(url=url):
                with self.assertRaisesRegex(ValueError, "HTTPS"):
                    handler.redirect_request(request, None, 302, "Found", {}, url)
        url = "https://example.com/asset.zip"
        redirected = handler.redirect_request(request, None, 302, "Found", {}, url)
        self.assertEqual(redirected.full_url, url)

    def test_rejects_invalid_release_metadata_before_downloading_zip(self):
        index, archive = fixture()
        valid = release(archive, index)
        asset = valid["assets"][0]
        cases = {
            "draft": ({"draft": True}, "published policy ZIP"),
            "prerelease": ({"prerelease": True}, "published policy ZIP"),
            "no assets": ({"assets": []}, "exactly one uploaded asset"),
            "duplicate match": ({"assets": [asset, asset]}, "exactly one uploaded asset"),
            "failed upload": (
                {"assets": [{**asset, "state": "starter"}]}, "exactly one uploaded asset"
            ),
            "wrong asset": (
                {"assets": [{**asset, "name": "other.zip"}]}, "exactly one uploaded asset"
            ),
            "wrong link": (
                {"assets": [{**asset, "browser_download_url": "https://example.com/other"}]},
                "exactly one uploaded asset",
            ),
            "misplaced link": ({"body": "\n" + valid["body"]}, "first release notes line"),
            "missing pin": ({"body": "Release notes"}, "one index checksum"),
            "duplicate pin": ({"body": (valid["body"] + "\n") * 2}, "one index checksum"),
            "malformed asset checksum": (
                {"assets": [{**asset, "digest": "sha256:123"}]}, "policy ZIP SHA-256"
            ),
            "conflicting asset checksum": (
                {"assets": [{**asset, "digest": f"sha256:{digest(b'older ZIP')}"}]},
                "policy ZIP SHA-256",
            ),
        }
        for label, (changes, message) in cases.items():
            with self.subTest(label=label):
                info = {**valid, **changes}
                with patch(
                    "updatePolicyShards.download", return_value=json.dumps(info).encode()
                ) as fetch:
                    with self.assertRaisesRegex(ValueError, message):
                        update(self.output, self.pin)
                    fetch.assert_called_once_with(RELEASE_URL)

    def update_version_2(self, shards=SHARDS_2, **changes):
        index, archive = fixture(
            shards=shards, change_index=lambda data: data.update(VERSION_2 | changes)
        )
        return self.run_update(release(archive, index), archive)

    def test_installs_a_version_2_set_only_on_the_app_s_scale(self):
        self.assertEqual(self.update_version_2(), 2)
        for name, value in (
            ("values_per_point", 255),
            ("values_per_point", None),
            ("no_value", 255),
            ("no_value", None),
            ("value_cap", 254),
        ):
            with self.subTest(name=name, value=value):
                with self.assertRaisesRegex(ValueError, "v1 or v2 index"):
                    self.update_version_2(**{name: value})

    def test_rejects_shards_of_another_version_than_the_index(self):
        not_gzip = {PONE: SHARDS_2[PONE], DEALER: b"CPS2"}
        for shards in (SHARDS, not_gzip):
            with self.assertRaisesRegex(ValueError, "not the version its index names"):
                self.update_version_2(shards=shards)
        index, archive = fixture(shards=SHARDS_2)
        with self.assertRaisesRegex(ValueError, "not the version its index names"):
            self.run_update(release(archive, index), archive)

    def test_rejects_invalid_index_metadata(self):
        for field, value in (
            ("schema", "other.v1"),
            ("schema", "pegging-policy-shards.v3"),
            ("probability_denominator", 1),
            ("shards", {"file": PONE}),
            ("shards", []),
        ):
            with self.subTest(field=field, value=value):
                index, archive = fixture(
                    change_index=lambda data: data.update({field: value})
                )
                with self.assertRaisesRegex(ValueError, "nonempty pegging-policy-shards"):
                    self.run_update(release(archive, index), archive)

    def test_rejects_traversal_in_a_listed_zip_member(self):
        index, archive = fixture(shards={"../outside.bin.gz": b"outside"})
        with self.assertRaisesRegex(ValueError, "Invalid or duplicate shard path"):
            self.run_update(release(archive, index), archive)

    def test_rejects_duplicate_index_entry(self):
        index, archive = fixture(
            change_index=lambda data: data["shards"].append(data["shards"][0])
        )
        with self.assertRaisesRegex(ValueError, "Invalid or duplicate shard path"):
            self.run_update(release(archive, index), archive)

    def test_rejects_wrong_shard_byte_count_with_matching_digest(self):
        index, archive = fixture(
            change_index=lambda data: data["shards"][1].update(bytes=0)
        )
        with self.assertRaisesRegex(ValueError, "byte count mismatch"):
            self.run_update(release(archive, index), archive)

    def test_restores_previous_set_when_install_raises_or_is_interrupted(self):
        index, archive = fixture()
        rename = Path.rename
        for failure in (OSError("install failed"), KeyboardInterrupt()):
            with self.subTest(failure=type(failure).__name__):
                def rename_with_failure(source, target):
                    if source.name == "incoming":
                        raise failure
                    return rename(source, target)

                with patch.object(Path, "rename", rename_with_failure):
                    with self.assertRaises(type(failure)):
                        self.run_update(release(archive, index), archive)
                self.assertEqual(self.previous.read_bytes(), b"previous set")
                self.assertEqual(list(self.output.iterdir()), [self.target])
                self.assertEqual(list(self.root.glob(f"{STAGING_PREFIX}*")), [])

    def test_stranded_staging_stays_outside_public_on_same_filesystem(self):
        index, archive = fixture()
        rename = Path.rename

        def rename_with_failure(source, target):
            if target == self.target:
                raise OSError(f"Cannot move {source.name}")
            return rename(source, target)

        with patch.object(Path, "rename", rename_with_failure):
            with self.assertRaisesRegex(OSError, "Cannot move previous"):
                self.run_update(release(archive, index), archive)
        self.assertFalse(self.target.exists())
        (backup,) = self.root.glob(f"{STAGING_PREFIX}*/previous/previous.bin")
        self.assertEqual(backup.read_bytes(), b"previous set")
        self.assertEqual(backup.stat().st_dev, self.output.stat().st_dev)
        self.assertEqual(list(self.output.parent.rglob("previous.bin")), [])

    def test_replaces_dangling_output_symlink(self):
        self.previous.unlink()
        self.target.rmdir()
        missing = self.target.with_name("missing")
        self.target.symlink_to(missing, target_is_directory=True)
        index, archive = fixture()

        self.assertEqual(self.run_update(release(archive, index), archive), 2)
        self.assertFalse(self.target.is_symlink())
        self.assertFalse(missing.exists())
        self.assertEqual((self.target / PONE).read_bytes(), SHARDS[PONE])

    def test_no_pin_skips_network_and_install(self):
        with patch("updatePolicyShards.download") as fetch, patch("builtins.print") as log:
            for preview in (False, True):
                install_pinned(self.output, self.pin, preview=preview)
            fetch.assert_not_called()
            log.assert_called_with("No pegging policy pin; skipping shard install")
        self.assertEqual(list(self.target.iterdir()), [self.previous])

    def test_tracked_pin_is_valid(self):
        validate_pin(json.loads(PIN.read_text(encoding="utf-8")))

    def test_rejects_invalid_pin_before_network_or_environment_write(self):
        pin = self.write_pin(*fixture())
        env_file = self.root / "github-env"
        for field, value, message in (
            ("url", "http://example.com/policy.zip", "HTTPS"),
            ("url", "https:///policy.zip", "HTTPS"),
            ("url", "https://example.com:abc/x.zip", "HTTPS"),
            ("url", "https://example.com:65536/x.zip", "HTTPS"),
            ("url", "https://example.com/bad path.zip", "HTTPS"),
            ("url", "https://example.com/é.zip", "HTTPS"),
            ("url", "https://\u96ea.example/x.zip", "HTTPS"),
            ("url", "https://bad%20host.example/x.zip", "HTTPS"),
            ("url", "\x00https://example.com/x.zip", "HTTPS"),
            ("url", "https:/\t/example.com/x.zip", "HTTPS"),
            ("url", None, "HTTPS"),
            ("index_sha256", None, "index_sha256"),
            ("index_sha256", "invalid", "index_sha256"),
            ("zip_sha256", "A" * 64, "zip_sha256"),
            ("zip_sha256", 0, "zip_sha256"),
        ):
            with self.subTest(field=field, value=value):
                invalid = {**pin, field: value}
                if value is None:
                    del invalid[field]
                self.pin.write_text(json.dumps(invalid), encoding="utf-8")
                with patch.dict(environ, {"GITHUB_ENV": str(env_file)}), patch(
                    "updatePolicyShards.download", side_effect=AssertionError("Unexpected download")
                ) as fetch:
                    for preview in (False, True):
                        with self.assertRaisesRegex(ValueError, message):
                            install_pinned(self.output, self.pin, preview=preview)
                    fetch.assert_not_called()
                self.assertFalse(env_file.exists())
                self.assertEqual(list(self.output.iterdir()), [self.target])

    def test_pinned_install_verifies_local_shards_before_skipping_network(self):
        index, archive = fixture()
        pin = self.write_pin(index, archive)
        with patch("updatePolicyShards.download", return_value=archive) as fetch:
            install_pinned(self.output, self.pin)
            install_pinned(self.output, self.pin)
            fetch.assert_called_once_with(pin["url"])
            shard = self.target / DEALER
            shard.write_bytes(bytes(len(SHARDS[DEALER])))
            install_pinned(self.output, self.pin)
            self.assertEqual(fetch.call_count, 2)
            self.assertEqual(shard.read_bytes(), SHARDS[DEALER])

    def test_unavailable_pinned_set_fails_before_install(self):
        self.write_pin(*fixture())
        with patch("updatePolicyShards.download", side_effect=OSError("offline")):
            with self.assertRaisesRegex(OSError, "offline"):
                install_pinned(self.output, self.pin)
        self.assertEqual(list(self.target.iterdir()), [self.previous])

    def test_preview_reuses_only_production_index_with_pinned_hash(self):
        index, archive = fixture()
        pin = self.write_pin(index, archive)
        env_file = self.root / "github-env"
        relative_url = f"/cribbage-trainer/{TAG}/{digest(index)}/"
        index_url = f"{PRODUCTION_URL}/{TAG}/{digest(index)}/shards.json"
        missing = HTTPError(index_url, 404, "Not Found", {}, BytesIO())
        self.addCleanup(missing.close)
        with patch.dict(environ, {"GITHUB_ENV": str(env_file)}):
            with patch("updatePolicyShards.download", return_value=index) as fetch:
                install_pinned(self.output, self.pin, preview=True)
                fetch.assert_called_once_with(index_url)
            self.assertEqual(list(self.target.iterdir()), [self.previous])
            self.assertEqual(
                env_file.read_text(encoding="utf-8"),
                f"VITE_POLICY_SHARDS_URL={relative_url}\n",
            )
            env_file.unlink()
            for response in (missing, index + b" ", IncompleteRead(index[:1]), BadStatusLine("")):
                with self.subTest(response=response):
                    (self.target / DEALER).unlink(missing_ok=True)
                    with patch("updatePolicyShards.download", side_effect=[response, archive]) as fetch:
                        install_pinned(self.output, self.pin, preview=True)
                        self.assertEqual([call.args[0] for call in fetch.call_args_list], [
                            index_url, pin["url"],
                        ])
                    self.assertFalse(env_file.exists())
                    self.assertEqual((self.target / DEALER).read_bytes(), SHARDS[DEALER])

    def test_preview_verification_rejects_paths_outside_the_checkout(self):
        index, archive = fixture()
        self.write_pin(index, archive)
        checkout = self.root / "pages-content"
        checkout.mkdir()
        outside = self.root.resolve() / "outside"
        with patch("updatePolicyShards.download", return_value=archive):
            install_pinned(outside / TAG, self.pin)

        with patch("updatePolicyShards.PIN", self.pin), patch.dict(environ, clear=True):
            for preview in (outside, Path("../outside")):
                with self.subTest(preview=preview):
                    with self.assertRaisesRegex(ValueError, "relative to the Pages checkout"):
                        verify_preview(checkout, preview)


if __name__ == "__main__":
    unittest.main()
