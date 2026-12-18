from pathlib import Path
from zipfile import BadZipFile, ZipFile

import docx2txt
from langchain_core.documents import Document
from langchain_text_splitters import MarkdownHeaderTextSplitter, RecursiveCharacterTextSplitter
from pypdf import PdfReader

from src.models.ingestion import InvalidDocument


def detect(path: Path, mime: str) -> str:
    with path.open("rb") as stream:
        header = stream.read(1024)
    if header.startswith(b"%PDF-"):
        return "pdf"
    if header.startswith(b"PK\x03\x04"):
        with ZipFile(path) as archive:
            if "word/document.xml" not in archive.namelist():
                raise InvalidDocument("Unsupported archive")
            if sum(entry.file_size for entry in archive.infolist()) > 50 * 1024 * 1024:
                raise InvalidDocument("DOCX exceeds decompression limit")
        return "docx"
    if b"\x00" in header or path.suffix in {".pdf", ".docx"}:
        raise InvalidDocument("Invalid file signature")
    if path.suffix in {".md", ".markdown"} or mime in {"text/markdown", "text/x-markdown"}:
        return "markdown"
    if path.suffix == ".txt" or mime == "text/plain":
        return "txt"
    raise InvalidDocument("Unsupported document type")


def load_sections(path: Path, kind: str) -> list[Document]:
    if kind == "pdf":
        with path.open("rb") as stream:
            reader = PdfReader(stream)
            if reader.is_encrypted or len(reader.pages) > 500:
                raise InvalidDocument("Encrypted PDF or more than 500 pages")
            return [
                Document(page_content=page.extract_text() or "", metadata={"pageNumber": index})
                for index, page in enumerate(reader.pages, 1)
            ]
    if kind == "docx":
        return [Document(page_content=docx2txt.process(str(path)))]
    text = path.read_text(encoding="utf-8-sig")
    if kind == "markdown":
        return MarkdownHeaderTextSplitter(
            headers_to_split_on=[("#" * i, f"heading{i}") for i in range(1, 7)],
            strip_headers=False,
        ).split_text(text)
    return [Document(page_content=text)]


def chunks_for(path: Path, mime: str) -> list[Document]:
    try:
        kind = detect(path, mime)
        sections = load_sections(path, kind)
    except InvalidDocument:
        raise
    except (UnicodeError, BadZipFile):
        raise InvalidDocument("Invalid archive or non-UTF-8 text") from None
    except Exception:
        raise InvalidDocument("Cannot parse document") from None

    if sum(len(section.page_content) for section in sections) > 500_000:
        raise InvalidDocument("Extracted text exceeds 500,000 characters")
    splitter = RecursiveCharacterTextSplitter(chunk_size=1800, chunk_overlap=200)
    chunks = splitter.split_documents(sections)
    if not chunks:
        raise InvalidDocument("No text found. Scanned documents require OCR.")
    for chunk in chunks:
        chunk.metadata["fileType"] = kind
        for key, value in chunk.metadata.items():
            if isinstance(value, str):
                chunk.metadata[key] = value[:256]
    return chunks

