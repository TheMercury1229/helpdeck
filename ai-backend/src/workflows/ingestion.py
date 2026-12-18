from datetime import timedelta
from itertools import batched
from typing import NoReturn
from zlib import compress, decompress

import httpx
import inngest
from cryptography.fernet import Fernet, InvalidToken
from langchain_core.documents import Document
from pinecone import ApiError
from pydantic import TypeAdapter

from src.core.config import settings
from src.models.ingestion import IngestionRequest, InvalidDocument
from src.services.download import validate_imagekit_url
from src.services.ingestion import extract_chunks
from src.services.vector_store import BATCH_SIZE, index_chunks

client = inngest.Inngest(app_id="supportly-ingestion", is_production=not settings.dev)
EVENT = "supportly/document.ingestion.requested"
chunk_list = TypeAdapter(list[Document])


async def enqueue(request: IngestionRequest) -> dict[str, str]:
    cipher = Fernet(settings.encryption_key)
    events = []
    for source in request.documents:
        validate_imagekit_url(source.url)
        events.append(inngest.Event(name=EVENT, data={
            "appId": request.appId,
            "documentId": source.documentId,
            "encryptedUrl": cipher.encrypt(source.url.encode()).decode(),
        }))
    ids = await client.send(events)
    return dict(zip((doc.documentId for doc in request.documents), ids, strict=True))


def _provider_error(message: str, status: int, retry_after: str = "") -> NoReturn:
    if status == 429 and retry_after.isdecimal():
        raise inngest.RetryAfterError(message, timedelta(seconds=int(retry_after))) from None
    if status < 500 and status not in (408, 429):
        raise inngest.NonRetriableError(message) from None
    raise RuntimeError(message) from None


def prepare_batches(encrypted_url: str) -> list[str]:
    cipher = Fernet(settings.encryption_key)
    try:
        url = cipher.decrypt(encrypted_url).decode()
        chunks = extract_chunks(url)
    except InvalidToken:
        raise inngest.NonRetriableError("Cannot decrypt download URL") from None
    except InvalidDocument as exc:
        raise inngest.NonRetriableError(str(exc)) from None
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code
        _provider_error(f"ImageKit download failed (HTTP {status})", status,
                        exc.response.headers.get("Retry-After", ""))
    except httpx.RequestError as exc:
        raise RuntimeError(f"ImageKit download failed ({type(exc).__name__})") from None

    # Checkpoint encrypted text only. Local files cannot survive step replays.
    batches = [
        cipher.encrypt(compress(chunk_list.dump_json(list(group)))).decode()
        for group in batched(chunks, BATCH_SIZE)
    ]
    if sum(len(batch) + 4 for batch in batches) >= 4 * 1024 * 1024:
        raise inngest.NonRetriableError("Extracted data exceeds Inngest's 4 MiB step limit")
    return batches


def write_batch(app_id: str, document_id: str, offset: int, batch: str) -> int:
    try:
        payload = Fernet(settings.encryption_key).decrypt(batch)
        chunks = chunk_list.validate_json(decompress(payload))
        return index_chunks(app_id, document_id, chunks, offset)
    except InvalidToken:
        raise inngest.NonRetriableError("Cannot decrypt saved chunks") from None
    except ApiError as exc:
        message = f"Pinecone document upsert failed (HTTP {exc.status_code}, {exc.code})"
        if exc.status_code == 400:
            message += ". Check the index schema and chunk_text embedding field."
        if exc.request_id:
            message += f" Request ID {exc.request_id}"
        headers = httpx.Headers(exc.headers or {})
        _provider_error(message, exc.status_code, headers.get("Retry-After", ""))


@client.create_function(
    fn_id="ingest-document",
    trigger=inngest.TriggerEvent(event=EVENT),
    concurrency=[
        inngest.Concurrency(limit=2),
        inngest.Concurrency(limit=1, key="event.data.appId"),
    ],
    retries=2,
)
def ingest_document(ctx: inngest.ContextSync) -> dict:
    data = ctx.event.data
    app_id, document_id = data["appId"], data["documentId"]
    batches = ctx.step.run("download-and-extract", prepare_batches, data["encryptedUrl"])
    count = 0
    for i, batch in enumerate(batches):
        count += ctx.step.run(
            f"pinecone-upsert-{i}", write_batch, app_id, document_id, count, batch
        )
    return {"appId": app_id, "documentId": document_id, "chunkCount": count, "status": "READY"}

