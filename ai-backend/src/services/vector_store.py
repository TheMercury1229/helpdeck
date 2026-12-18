from langchain_core.documents import Document
from pinecone import AsyncIndex, EmbedQuery, Index

from src.core.config import settings
from src.models.answering import Chunk

# Pinecone's limit for document schemas with integrated embedding.
BATCH_SIZE = 96


def index_chunks(
    app_id: str, document_id: str, chunks: list[Document], offset: int
) -> int:
    documents = [
        {
            **chunk.metadata,
            "_id": f"{document_id}#chunk-{i}",
            "appId": app_id,
            "documentId": document_id,
            "chunkIndex": i,
            "chunk_text": chunk.page_content,
        }
        for i, chunk in enumerate(chunks, start=offset)
    ]
    with Index(host=settings.index_host, api_key=settings.pinecone_key) as index:
        result = index.documents.upsert(namespace=app_id, documents=documents)
    if result.upserted_count != len(documents):
        raise RuntimeError("Pinecone acknowledged only part of the document batch")
    return result.upserted_count


async def search_chunks(app_id: str, query: str, top_k: int = 8) -> list[Chunk]:
    async with AsyncIndex(host=settings.index_host, api_key=settings.pinecone_key) as index:
        result = await index.documents.search(
            namespace=app_id,
            score_by=[EmbedQuery(field="chunk_text", query=query)],
            top_k=top_k,
            include_fields=["appId", "documentId", "chunkIndex", "chunk_text", "pageNumber"],
            timeout=10,
        )
    return [
        Chunk(
            id=doc.id,
            text=doc.chunk_text,
            documentId=doc.documentId,
            chunkIndex=doc.chunkIndex,
            pageNumber=doc.get("pageNumber"),
        )
        for doc in result.matches if doc.get("appId") == app_id
    ]

