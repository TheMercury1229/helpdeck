from pydantic import BaseModel, ConfigDict, Field, field_validator

from src.models.common import Identifier


class Source(BaseModel):
    model_config = ConfigDict(extra="forbid")
    documentId: Identifier
    url: str = Field(min_length=1, max_length=4096, repr=False)


class IngestionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    appId: Identifier
    documents: list[Source] = Field(min_length=1, max_length=25)

    @field_validator("documents")
    @classmethod
    def unique_ids(cls, documents: list[Source]) -> list[Source]:
        if len({item.documentId for item in documents}) != len(documents):
            raise ValueError("Duplicate document ID")
        return documents


class Accepted(BaseModel):
    appId: Identifier
    eventIds: dict[str, str]


class InvalidDocument(ValueError):
    """Permanent failure with a safe, public error message."""

