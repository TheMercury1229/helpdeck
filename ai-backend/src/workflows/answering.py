import logging
from typing import Literal

from langgraph.graph import END, START, StateGraph
from langgraph.runtime import Runtime
from langgraph.types import Command

from src.core.config import settings
from src.models.answering import AnswerRequest, AnswerState
from src.services import answering
from src.services.llm import TurnModels
from src.services.vector_store import search_chunks

logger = logging.getLogger("uvicorn.error.supportly.retrieval")

MAX_SEARCHES = 4
TOP_K = 8
REPLIES = {
    "greeting": "Hi! How can I help you with {app}?",
    "clarify": "Could you tell me a little more about what you need help with?",
    "out_of_scope": "I can only help with questions about {app}.",
    "insufficient_context": "I couldn't find that in {app}'s documentation.",
}


def _reply(runtime: Runtime[TurnModels], app: str, outcome: str) -> Command[Literal["__end__"]]:
    text = REPLIES[outcome].format(app=app)
    runtime.stream_writer(("token", {"text": text}))
    runtime.stream_writer(("done", {"outcome": outcome}))
    return Command(goto=END)


async def classify(
    state: AnswerState, runtime: Runtime[TurnModels],
) -> Command[Literal["retrieve", "__end__"]]:
    runtime.stream_writer(("status", {"stage": "classifying"}))
    request = state["request"]
    route = await answering.classify(runtime.context, request)
    if route.question is None:
        return _reply(runtime, request.appName, route.intent)
    return Command(goto="retrieve", update={
        "question": route.question,
        "searches": [route.question],
    })


async def retrieve(
    state: AnswerState, runtime: Runtime[TurnModels],
) -> Command[Literal["evaluate", "__end__"]]:
    searches = state["searches"]
    runtime.stream_writer(("status", {"stage": "retrieving", "attempt": len(searches)}))
    request = state["request"]
    hits = await search_chunks(request.appId, searches[-1], TOP_K)
    if settings.dev and settings.log_retrieved_chunks:
        logger.info(
            "Retrieved %d chunks | app=%s | attempt=%d%s",
            len(hits), request.appId, len(searches),
            "".join(
                f"\n  [{rank}] {hit.model_dump_json(exclude_none=True)}"
                for rank, hit in enumerate(hits, 1)
            ),
        )
    seen = state["seen"].copy()
    candidates = state["chunks"][:2]
    for hit in hits:
        if hit.id not in seen:
            candidates.append(hit)
            seen.add(hit.id)
        if len(candidates) == TOP_K:
            break
    if seen == state["seen"]:
        return _reply(runtime, request.appName, "insufficient_context")
    return Command(goto="evaluate", update={"chunks": candidates, "seen": seen})


def _normalize(text: str) -> str:
    return " ".join(text.casefold().split())


async def evaluate(
    state: AnswerState, runtime: Runtime[TurnModels],
) -> Command[Literal["answer", "retrieve", "__end__"]]:
    searches, chunks = state["searches"], state["chunks"]
    runtime.stream_writer(("status", {"stage": "evaluating", "attempt": len(searches)}))
    result = await answering.evaluate(runtime.context, state["question"], searches, chunks)
    if result.sufficient:
        selected = [chunks[i - 1] for i in result.rankedIds]
        return Command(goto="answer", update={"chunks": selected})

    rewrite = result.rewrite
    if (
        not rewrite
        or len(searches) >= MAX_SEARCHES
        or _normalize(rewrite) in {_normalize(q) for q in searches}
    ):
        return _reply(runtime, state["request"].appName, "insufficient_context")
    return Command(goto="retrieve", update={"searches": [*searches, rewrite]})


async def answer(state: AnswerState, runtime: Runtime[TurnModels]) -> None:
    runtime.stream_writer(("status", {"stage": "answering"}))
    chunks = state["chunks"]
    async for text in answering.stream_answer(runtime.context, state["question"], chunks):
        runtime.stream_writer(("token", {"text": text}))
    fields = {"documentId", "chunkIndex", "pageNumber"}
    sources = [
        {"number": i, **chunk.model_dump(include=fields, exclude_none=True)}
        for i, chunk in enumerate(chunks, 1)
    ]
    runtime.stream_writer(("sources", {"items": sources}))
    runtime.stream_writer(("done", {"outcome": "answered"}))


graph = (
    StateGraph(AnswerState, context_schema=TurnModels)
    .add_node(classify)
    .add_node(retrieve)
    .add_node(evaluate)
    .add_node(answer)
    .add_edge(START, "classify")
    .add_edge("answer", END)
    .compile()
)


def stream_events(request: AnswerRequest):
    state = AnswerState(request=request, question="", searches=[], chunks=[], seen=set())
    return graph.astream(state, context=TurnModels(), stream_mode="custom")
