from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote

import httpx

from src.core.config import settings
from src.models.ingestion import InvalidDocument

MAX_BYTES = 10 * 1024 * 1024
SUFFIXES = {".pdf", ".txt", ".docx", ".md", ".markdown"}


def validate_imagekit_url(value: str) -> httpx.URL:
    try:
        url = httpx.URL(value)
    except (httpx.InvalidURL, ValueError):
        raise InvalidDocument("Invalid download URL") from None
    if (
        url.scheme != "https" or url.host != settings.imagekit_host
        or url.port is not None or url.userinfo or url.fragment
    ):
        raise InvalidDocument("Expected an HTTPS URL on the configured ImageKit host")
    return url


@contextmanager
def download(client: httpx.Client, value: str) -> Iterator[tuple[Path, str]]:
    url = validate_imagekit_url(value)
    suffix = Path(unquote(url.path)).suffix.lower()
    with TemporaryDirectory(prefix="supportly-") as directory:
        path = Path(directory) / ("source" + (suffix if suffix in SUFFIXES else ""))
        with client.stream(
            "GET", url, follow_redirects=False, headers={"Accept-Encoding": "identity"}
        ) as response:
            if response.status_code in (401, 403):
                raise InvalidDocument("Download denied or expired. Submit a fresh signed URL.")
            response.raise_for_status()
            mime = response.headers.get("content-type", "").split(";")[0].strip().lower()
            with path.open("wb") as target:
                for block in response.iter_bytes(65536):
                    if target.tell() + len(block) > MAX_BYTES:
                        raise InvalidDocument("File exceeds 10 MiB")
                    target.write(block)
        yield path, mime

