import logging
from collections.abc import AsyncIterator
from contextlib import aclosing

from fastapi import APIRouter, Depends, HTTPException
from fastapi.sse import EventSourceResponse, ServerSentEvent
from pinecone import PineconeError

from src.core.config import settings
from src.models.answering import AnswerError, AnswerRequest
from src.workflows.answering import stream_events

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/answers", tags=["Answering"])


def require_answering() -> None:
    if not settings.answering_ready():
        raise HTTPException(503, "Configure Pinecone and at least one model provider")


@router.post(
    "",
    response_class=EventSourceResponse,
    dependencies=[Depends(require_answering)],
    max_body_size=64_000,
)
async def create_answer(request: AnswerRequest) -> AsyncIterator[ServerSentEvent]:
    """Stream one support answer for an app authorized by the calling backend."""
    try:
        async with aclosing(stream_events(request)) as events:
            async for event, data in events:
                yield ServerSentEvent(event=event, data=data)
    except AnswerError as exc:
        yield ServerSentEvent(event="error", data={"code": str(exc)})
    except PineconeError as exc:
        logger.warning("Document search failed (%s)", type(exc).__name__)
        yield ServerSentEvent(event="error", data={"code": "retrieval_unavailable"})
    except Exception as exc:
        # SDK exception messages can include customer data or request headers.
        logger.error("Answering failed (%s)", type(exc).__name__)
        yield ServerSentEvent(event="error", data={"code": "answer_failed"})
