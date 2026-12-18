from fastapi import APIRouter, HTTPException

from src.core.config import settings
from src.models.ingestion import Accepted, IngestionRequest, InvalidDocument
from src.workflows.ingestion import enqueue

router = APIRouter(prefix="/ingestions", tags=["Ingestion"])


@router.post("", status_code=202, max_body_size=160_000)
async def create_ingestion(request: IngestionRequest) -> Accepted:
    """Queue one independent Inngest run per document."""
    if not settings.ready():
        raise HTTPException(503, "Configure ingestion environment variables")
    try:
        ids = await enqueue(request)
    except InvalidDocument as exc:
        raise HTTPException(422, str(exc)) from None
    except Exception:
        raise HTTPException(503, "Could not confirm Inngest dispatch") from None
    return Accepted(appId=request.appId, eventIds=ids)

