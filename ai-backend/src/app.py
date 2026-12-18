import logging

import inngest.fast_api
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from src.controllers.answering import router as answering_router
from src.controllers.ingestion import router as ingestion_router
from src.workflows.ingestion import client, ingest_document

logging.getLogger("httpx").setLevel(logging.WARNING)

app = FastAPI(title="Supportly AI")
app.include_router(ingestion_router)
app.include_router(answering_router)
# Answering can run independently of the ingestion worker.
if not client.is_production or client.signing_key:
    inngest.fast_api.serve(app, client, [ingest_document])


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    # Never echo signed URLs from invalid payloads.
    return JSONResponse(status_code=422, content={"detail": [
        {"loc": error["loc"], "msg": error["msg"]} for error in exc.errors()
    ]})

