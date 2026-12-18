import httpx
from langchain_core.documents import Document

from src.services.documents import chunks_for
from src.services.download import download


def extract_chunks(url: str) -> list[Document]:
    with httpx.Client(timeout=httpx.Timeout(60, connect=10), trust_env=False) as client:
        with download(client, url) as (path, mime):
            return chunks_for(path, mime)

