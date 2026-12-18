import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch
from zipfile import ZipFile

import httpx
import inngest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from langchain_core.documents import Document
from pinecone import ApiError
from pypdf import PdfWriter

from src.app import app
from src.core.config import settings
from src.models.ingestion import InvalidDocument
from src.services.documents import chunks_for
from src.services.download import download
from src.workflows.ingestion import client, ingest_document, prepare_batches, write_batch

URL = "https://ik.imagekit.io/example/a.md?ik-s=testsecret"


class IngestionTests(unittest.TestCase):
    def setUp(self):
        self.api = TestClient(app)
        self.addCleanup(self.api.close)
        config = settings.model_copy(update=dict(
            encryption_key=Fernet.generate_key().decode(),
            pinecone_key="p", index_host="test.pinecone.io",
            imagekit_host="ik.imagekit.io", dev=True,
        ))
        for module in ["controllers.ingestion", "workflows.ingestion", "services.download",
                       "services.vector_store"]:
            self.enterContext(patch(f"src.{module}.settings", config))
        self.send = self.enterContext(patch.object(client, "send", new_callable=AsyncMock))
        self.send.return_value = ["a", "b"]
        self.body = {"appId": "app1", "documents": [
            {"documentId": "doc1", "url": URL}, {"documentId": "doc2", "url": URL},
        ]}

    def test_dispatch_and_worker(self):
        response = self.api.post("/ingestions", json=self.body)
        self.assertEqual(response.status_code, 202, response.text)
        self.assertEqual(response.json()["eventIds"], {"doc1": "a", "doc2": "b"})
        self.send.assert_awaited_once()
        events = self.send.await_args.args[0]
        self.assertNotIn("testsecret", str(events))
        requests = []

        def reply(request):
            requests.append(request)
            return httpx.Response(200, text="# Overview\nHello\n## Details\nWorld")

        http = httpx.Client(transport=httpx.MockTransport(reply))
        with patch(
            "src.services.ingestion.httpx.Client", return_value=http
        ), patch("src.services.vector_store.Index") as index:
            write = index.return_value.__enter__.return_value.documents.upsert
            write.return_value.upserted_count = 2
            step = Mock()
            step.run.side_effect = lambda name, fn, *args: fn(*args)
            result = ingest_document._handler(SimpleNamespace(event=events[0], step=step))
            self.assertEqual(result["chunkCount"], 2)
            self.assertEqual([req.method for req in requests], ["GET"])
            self.assertEqual([call.args[0] for call in step.run.call_args_list],
                             ["download-and-extract", "pinecone-upsert-0"])
            write.assert_called_once()
            self.assertEqual(write.call_args.kwargs["namespace"], "app1")
            docs = write.call_args.kwargs["documents"]
            self.assertEqual(docs[1]["heading2"], "Details")
            self.assertIn("World", docs[1]["chunk_text"])
            self.assertEqual(docs[1]["_id"], "doc1#chunk-1")
            self.assertNotIn("testsecret", str(docs))

    def test_public_and_signed_urls_in_same_batch(self):
        self.body["documents"][0]["url"] = "https://ik.imagekit.io/example/Menu%20&%20Prices.pdf"
        response = self.api.post("/ingestions", json=self.body)
        self.assertEqual(response.status_code, 202, response.text)
        self.send.assert_awaited_once()

    def test_reject_invalid_inputs_before_dispatch(self):
        for url in ("http://ik.imagekit.io/a?ik-s=x", "https://example.com/?ik-s=x", "https://example.com/a.pdf"):
            self.body["documents"][0]["url"] = url
            response = self.api.post("/ingestions", json=self.body)
            self.assertEqual(response.status_code, 422)
            self.assertNotIn("testsecret", response.text)
        self.body["documents"][0] = self.body["documents"][1]
        self.assertEqual(self.api.post("/ingestions", json=self.body).status_code, 422)
        self.send.assert_not_called()

    def test_temp_cleanup(self):
        with httpx.Client(transport=httpx.MockTransport(lambda req: httpx.Response(200, content=b"\x00"))) as http:
            with self.assertRaises(InvalidDocument):
                with download(http, URL) as (path, mime):
                    chunks_for(path, mime)
            self.assertFalse(path.parent.exists())

    def test_txt_docx_and_pdf(self):
        with TemporaryDirectory() as folder:
            path = Path(folder) / "a.txt"
            path.write_text("hello world " * 10000)
            chunks = chunks_for(path, "text/plain")
            self.assertGreater(len(chunks), 40)
            self.assertTrue(all(len(chunk.page_content) <= 1800 for chunk in chunks))
            with ZipFile(path, "w") as archive:
                archive.writestr("word/document.xml",
                    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
                    '<w:p><w:r><w:t>Supportly</w:t></w:r></w:p></w:document>')
            self.assertEqual(chunks_for(path, "")[0].page_content, "Supportly")
            writer = PdfWriter()
            writer.add_blank_page(width=100, height=100)
            writer.write(str(path))
            with self.assertRaisesRegex(InvalidDocument, "OCR"):
                chunks_for(path, "")

    def test_registration(self):
        info = self.api.get("/api/inngest").json()
        self.assertEqual(info["function_count"], 1)

    def test_expired_url(self):
        self.api.post("/ingestions", json=self.body)
        event = self.send.await_args.args[0][0]
        http = httpx.Client(transport=httpx.MockTransport(lambda req: httpx.Response(403)))
        with patch("src.services.ingestion.httpx.Client", return_value=http):
            with self.assertRaisesRegex(inngest.NonRetriableError, "expired"):
                prepare_batches(event.data["encryptedUrl"])

    def test_invalid_event(self):
        with self.assertRaises(inngest.NonRetriableError):
            prepare_batches("invalid")

    def checkpoints(self, count):
        self.api.post("/ingestions", json=self.body)
        event = self.send.await_args.args[0][0]
        docs = [Document(page_content="Confidential text")] * count
        with patch("src.workflows.ingestion.extract_chunks", return_value=docs):
            return prepare_batches(event.data["encryptedUrl"])

    def test_batch_boundaries_and_encrypted_replay(self):
        batches = self.checkpoints(97)
        self.assertEqual(len(batches), 2)
        self.assertNotIn("Confidential text", str(batches))
        with patch("src.services.vector_store.Index") as index:
            write = index.return_value.__enter__.return_value.documents.upsert
            write.side_effect = [SimpleNamespace(upserted_count=n) for n in (96, 1, 1)]
            self.assertEqual(write_batch("app1", "doc1", 0, batches[0]), 96)
            for _ in range(2):
                self.assertEqual(write_batch("app1", "doc1", 96, batches[1]), 1)
            self.assertEqual(write.call_args.kwargs["documents"][0]["_id"], "doc1#chunk-96")
            self.assertEqual(write.call_args_list[-1], write.call_args_list[-2])

    def test_pinecone_error_handling(self):
        batch = self.checkpoints(1)[0]
        with patch("src.services.vector_store.Index") as index:
            write = index.return_value.__enter__.return_value.documents.upsert
            write.side_effect = ApiError("private contents", 400, code="INVALID_ARGUMENT")
            with self.assertRaisesRegex(inngest.NonRetriableError, "INVALID_ARGUMENT") as error:
                write_batch("app1", "doc1", 0, batch)
            self.assertNotIn("private contents", str(error.exception))
            write.side_effect = ApiError("busy", 429, headers={"Retry-After": "10"})
            with self.assertRaises(inngest.RetryAfterError):
                write_batch("app1", "doc1", 0, batch)
            write.side_effect = ApiError("unavailable", 503)
            with self.assertRaisesRegex(RuntimeError, "503"):
                write_batch("app1", "doc1", 0, batch)

