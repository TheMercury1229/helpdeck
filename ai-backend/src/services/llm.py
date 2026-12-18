from collections.abc import AsyncIterator, Iterator
from dataclasses import dataclass, field
from functools import cache
from typing import Literal

import httpx
from langchain_core.exceptions import ModelError, OutputParserException
from langchain_core.prompts import ChatPromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_groq import ChatGroq
from pydantic import BaseModel, ValidationError

from src.core.config import settings
from src.models.answering import AnswerError

Provider = Literal["groq", "gemini"]
Stage = Literal["classify", "evaluate", "answer"]
PRIMARY: dict[Stage, Provider] = {
    "classify": "groq",
    "evaluate": "gemini",
    "answer": "groq",
}


@cache
def _client(provider: Provider) -> ChatGroq | ChatGoogleGenerativeAI:
    if provider == "groq":
        return ChatGroq(
            model="openai/gpt-oss-120b",
            api_key=settings.groq_key,
            reasoning_effort="low",
            model_kwargs={"include_reasoning": False},
            max_tokens=2048,
            timeout=30,
            max_retries=0,
        )
    return ChatGoogleGenerativeAI(
        model="gemini-3.5-flash-lite",
        api_key=settings.gemini_key,
        max_tokens=2048,
        timeout=30,
        max_retries=1,  # Google counts the initial attempt.
    )


def _transient(exc: Exception) -> bool:
    if isinstance(exc, ModelError):
        return exc.is_retryable
    # Groq preserves the HTTP status or chains the transport timeout.
    status = getattr(exc, "status_code", None)
    return (
        status == 429
        or (isinstance(status, int) and 500 <= status < 600)
        or isinstance(exc, (TimeoutError, httpx.TimeoutException))
        or isinstance(exc.__cause__, (TimeoutError, httpx.TimeoutException))
    )


@dataclass
class TurnModels:
    """Model clients are shared, failed providers are local to this turn."""

    failed: set[Provider] = field(default_factory=set)

    def _providers(self, stage: Stage) -> Iterator[Provider]:
        primary = PRIMARY[stage]
        for provider in (primary, "gemini" if primary == "groq" else "groq"):
            key = settings.groq_key if provider == "groq" else settings.gemini_key
            if key and provider not in self.failed:
                yield provider

    async def structured[T: BaseModel](
        self,
        stage: Literal["classify", "evaluate"],
        prompt: ChatPromptTemplate,
        inputs: dict[str, str],
        schema: type[T],
    ) -> T:
        for provider in self._providers(stage):
            try:
                client = _client(provider)
                options = {"strict": True} if provider == "groq" else {}
                chain = prompt | client.with_structured_output(
                    schema, method="json_schema", **options
                )
                return schema.model_validate(await chain.ainvoke(inputs))
            except (OutputParserException, ValidationError) as exc:
                raise AnswerError("invalid_model_output") from exc
            except Exception as exc:
                if not _transient(exc):
                    raise
                self.failed.add(provider)
        raise AnswerError("provider_unavailable")

    async def stream(self, prompt: ChatPromptTemplate, inputs: dict[str, str]) -> AsyncIterator[str]:
        for provider in self._providers("answer"):
            started = False
            try:
                chain = prompt | _client(provider)
                async for chunk in chain.astream(inputs):
                    if chunk.text:
                        started = True
                        yield str(chunk.text)
                    if chunk.response_metadata.get("finish_reason") in {"length", "MAX_TOKENS"}:
                        raise AnswerError("stream_interrupted")
            except AnswerError:
                raise
            except Exception as exc:
                if started:
                    raise AnswerError("stream_interrupted") from exc
                if not _transient(exc):
                    raise
                self.failed.add(provider)
                continue
            if not started:
                raise AnswerError("invalid_model_output")
            return
        raise AnswerError("provider_unavailable")
