import os
from pathlib import Path

from dotenv import load_dotenv
from pydantic import BaseModel, ConfigDict, SecretStr

load_dotenv(Path(__file__).resolve().parents[2] / ".env")


class Settings(BaseModel):
    model_config = ConfigDict(frozen=True, hide_input_in_errors=True)

    encryption_key: str = os.getenv("INGESTION_ENCRYPTION_KEY", "")
    pinecone_key: str = os.getenv("PINECONE_API_KEY", "")
    index_host: str = os.getenv("PINECONE_INDEX_HOST", "").removeprefix("https://").rstrip("/")
    imagekit_host: str = os.getenv("IMAGEKIT_HOST", "ik.imagekit.io").lower()
    dev: bool = os.getenv("INNGEST_DEV") == "1"
    log_retrieved_chunks: bool = os.getenv("LOG_RETRIEVED_CHUNKS", "1") == "1"
    groq_key: SecretStr = SecretStr(os.getenv("GROQ_API_KEY", "").strip())
    gemini_key: SecretStr = SecretStr(os.getenv("GEMINI_API_KEY", "").strip())

    def answering_ready(self) -> bool:
        return bool(
            self.pinecone_key and self.index_host.endswith(".pinecone.io")
            and (self.groq_key or self.gemini_key)
        )

    def ready(self) -> bool:
        return bool(
            self.encryption_key and self.pinecone_key
            and self.index_host.endswith(".pinecone.io")
            and (self.dev or (os.getenv("INNGEST_EVENT_KEY") and os.getenv("INNGEST_SIGNING_KEY")))
        )


settings = Settings()

