from typing import Annotated, Literal, Self, TypedDict

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from src.models.common import Identifier

MessageText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


class HistoryMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["user", "assistant"]
    content: MessageText


class AnswerRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    appId: Identifier
    appName: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=128)]
    appDescription: MessageText
    appMetadata: dict[str, MessageText] = Field(default_factory=dict, max_length=12)
    messageHistory: list[HistoryMessage] = Field(default_factory=list, max_length=8)
    query: MessageText


class Route(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)
    intent: Literal["relevant", "greeting", "clarify", "out_of_scope"]
    question: str | None

    @model_validator(mode="after")
    def check_question(self) -> Self:
        if self.intent == "relevant" and not self.question:
            raise ValueError("A relevant query needs a standalone question")
        if self.intent != "relevant" and self.question is not None:
            raise ValueError("Only relevant queries may start a search")
        return self


class Evaluation(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)
    sufficient: bool
    rankedIds: list[int]
    rewrite: str | None

    @model_validator(mode="after")
    def check_evidence(self) -> Self:
        if self.sufficient != bool(self.rankedIds):
            raise ValueError("Ranked IDs must be present exactly when evidence is sufficient")
        if len(set(self.rankedIds)) != len(self.rankedIds) or len(self.rankedIds) > 4:
            raise ValueError("Expected at most four distinct IDs")
        if self.rewrite == "" or (self.sufficient and self.rewrite is not None):
            raise ValueError("Invalid rewrite")
        return self


class Chunk(BaseModel):
    id: str
    text: str = Field(min_length=1)
    documentId: Identifier
    chunkIndex: int = Field(ge=0)
    pageNumber: int | None = Field(default=None, ge=1)


class AnswerState(TypedDict):
    request: AnswerRequest
    question: str
    searches: list[str]
    seen: set[str]
    chunks: list[Chunk]


class AnswerError(Exception):
    """A public error code, without provider details or user content."""
