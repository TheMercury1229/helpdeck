# Supportly AI

Supportly uses FastAPI to index each app's support documents and stream answers
grounded in those documents. The calling backend authorizes the app and document
IDs, stores conversation history, and supplies the business profile. Keep both
endpoints private to that backend.

| Endpoint | What it does | Response |
| --- | --- | --- |
| [`POST /ingestions`](#post-ingestions) | Queues one Inngest job per ImageKit document and indexes its chunks in the app's Pinecone namespace. | HTTP 202 with event IDs |
| [`POST /answers`](#post-answers) | Runs one LangGraph workflow for a support question using the app's indexed documents. | HTTP 200 with server-sent events (SSE) |

## Express integration

Use `http://127.0.0.1:8000` locally. The paths above have no `/api` prefix.
Send `Content-Type: application/json` and use the exact camelCase keys shown below.
The running service exposes its schemas at [`/openapi.json`](http://127.0.0.1:8000/openapi.json).
Neither endpoint authenticates callers. Restrict access to the backend and
resolve `appId` from the authorized app or widget session on every request.
That ID selects the Pinecone namespace for both writes and reads.

These are suggested Express routes to add. Only the FastAPI endpoints above
exist in this service.

| Suggested Express route | Client body | What Express supplies |
| --- | --- | --- |
| `POST /api/apps/:appId/documents/ingest` | `{"documentIds":["doc_1"]}` | Check the caller's access, load documents belonging to the app, generate ImageKit URLs and call `/ingestions`. Save the returned event ID per document. |
| `POST /api/conversations/:conversationId/messages` | `{"query":"What about a large one?"}` | Check conversation ownership, load its app and previous messages, then call `/answers` and forward the stream. |

Keep conversation IDs, user IDs, timestamps and database fields in Express.
The AI service rejects extra request fields. Both `appId` and `documentId` must
match `^[a-zA-Z0-9_-]{1,128}$`. Use stable, globally unique app IDs and reuse
the same document IDs when resolving sources.

### HTTP errors for both endpoints

Check the upstream status before sending response headers to the client.

| Status | Meaning | Backend action |
| --- | --- | --- |
| `413` | JSON body exceeds the endpoint's byte limit. | Shorten history or split the ingestion batch. |
| `422` | Invalid body, duplicate document ID or disallowed download URL. | Correct the payload. Validation errors have a `detail` array of `{loc, msg}` entries. URL errors have a `detail` string. |
| `503` | Missing configuration or unconfirmed Inngest dispatch. | Inspect the `detail` string server-side. Check Inngest before resubmitting an uncertain dispatch to avoid duplicate jobs. |

If the AI service cannot be reached, handle it as an upstream failure in
Express. Never return a successful empty chat message.

## Local setup

From `ai-backend`, run `uv sync --locked` with Python 3.14 or later. Copy
[`.env.example`](.env.example) to `.env` if missing. Set `PINECONE_API_KEY`
and `PINECONE_INDEX_HOST` to use a Pinecone document index with integrated
embeddings on the `chunk_text` string field. The current index uses
`llama-text-embed-v2`.

For answering, configure at least one model key. With both keys configured,
the service splits calls within each request.

| Key | Model | Role |
| --- | --- | --- |
| `GROQ_API_KEY` | `openai/gpt-oss-120b` | Classify the question, resolve follow-ups and stream the answer |
| `GEMINI_API_KEY` | `gemini-3.5-flash-lite` | Check evidence and rank passages or rewrite the search in one call |

Start the API with `uv run python main.py`. Open the [local API docs](http://127.0.0.1:8000/docs)
for request schemas. If the app already has indexed documents, answering works
without an Inngest worker. Otherwise, follow [document ingestion](#post-ingestions)
and wait for the documents to reach `READY`.

## POST /answers

Send JSON to `POST /answers`. Use the same `appId` used during ingestion.
`appMetadata` describes the business and its audience. Prices, policies and
product details come from the indexed documents.

```json
{
  "appId": "app_123",
  "appName": "Slice & Co",
  "appDescription": "Customer support for the restaurant's menu and pricing",
  "appMetadata": {
    "about": "Slice & Co is a pizzeria in Pune."
  },
  "messageHistory": [
    {"role": "user", "content": "How much is a medium Classic Margherita?"},
    {"role": "assistant", "content": "The medium Classic Margherita costs ₹349 before GST."}
  ],
  "query": "What about a large one?"
}
```

The JSON body limit is **64,000 bytes**. Send prior messages in chronological
order, excluding the current query even if Express has already saved it.

| Field | Required | Value |
| --- | --- | --- |
| `appId` | Yes | Authorized app identifier, shared with ingestion |
| `appName` | Yes | Display name, 1–128 characters |
| `appDescription` | Yes | Purpose of this assistant, 1–4,000 characters |
| `appMetadata` | No | Up to 12 business background fields with string values of 1–4,000 characters each. Defaults to `{}`. |
| `messageHistory` | No | Up to eight `{role, content}` objects. Role is `user` or `assistant`. Content is 1–4,000 characters. Defaults to `[]`. |
| `query` | Yes | Current user message, 1–4,000 characters |

Text values must be nonblank after trimming. Omit optional fields when unused.

### How answering works

1. The classifier uses the business profile and conversation to turn a follow-up
   into a standalone question. Greetings, unclear requests and unrelated questions
   receive fixed replies without a search.
2. Pinecone returns up to eight chunks from the app's namespace. The evaluator
   checks whether the evidence answers the full question and ranks up to four
   supporting chunks. The answer model receives the question and selected text.
3. If the evidence is incomplete, the evaluator can suggest a new search in the
   same call. The workflow allows three retries and stops early if the query
   repeats or retrieval finds no new chunks. If evidence remains insufficient,
   the user receives a fixed reply explaining that the information is unavailable.

With one key, the configured provider handles all stages. With both keys, a
timeout, HTTP 429 or server error before the first answer token can trigger one
retry of the failed stage on the other provider. The workflow skips the failed
provider for the rest of that turn and never restarts a partial answer.

### Forwarding the stream

Use a streaming POST from Express with `Accept: text/event-stream`. Check for
HTTP 200 and a `text/event-stream` content type before opening the downstream
stream. Preserve event names and blank lines. Disable proxy buffering and
cancel the upstream fetch when the client disconnects.

An abbreviated successful response looks like this.

```text
event: status
data: {"stage":"classifying"}

event: status
data: {"stage":"retrieving","attempt":1}

event: status
data: {"stage":"evaluating","attempt":1}

event: status
data: {"stage":"answering"}

event: token
data: {"text":"A large Classic Margherita costs"}

event: token
data: {"text":" ₹499 before GST [1]."}

event: sources
data: {"items":[{"number":1,"documentId":"doc_1","chunkIndex":0,"pageNumber":1}]}

event: done
data: {"outcome":"answered"}

```

For persistence, use an SSE parser while forwarding the response. Network
chunks can contain partial events or multiple events. Decode UTF-8 incrementally,
ignore keepalive comments, and parse the JSON in each complete event's `data`.

| Event | Backend action |
| --- | --- |
| `status` | Forward progress. `retrieving` and `evaluating` can repeat with `attempt` from 1 to 4. |
| `token` | Append `text` in order, preserving whitespace. One token may be only part of a word. |
| `sources` | Keep `items` with the reply. Source numbers and PDF page numbers start at 1. Chunk indexes start at 0. Resolve `documentId` within the same app. |
| `done` | Save the complete assistant message, sources and `outcome` once. Outcomes are `answered`, `greeting`, `clarify`, `out_of_scope` and `insufficient_context`. |
| `error` | Stop and mark the turn failed. No `done` follows. Treat a disconnect before `done` as incomplete too. |

Fixed replies skip `sources` and still end with `done`. Use the structured
`sources.items` for document references because inline citation formatting can
vary. A terminal error carries `{"code":"stream_interrupted"}` or another code
from the table below. Once streaming starts, HTTP status stays 200.

| Error code | Meaning |
| --- | --- |
| `provider_unavailable` | No configured model provider remains available for the turn. |
| `retrieval_unavailable` | Pinecone could not complete the search. |
| `invalid_model_output` | A model returned invalid structured data, unknown passage IDs or an empty answer. |
| `stream_interrupted` | Generation stopped early. Avoid replaying the request into a partial response. |
| `answer_failed` | Unexpected failure. Check the AI service logs. |

In local development (`INNGEST_DEV=1`), retrieval logs include full chunk text
for each attempt. Set `LOG_RETRIEVED_CHUNKS=0` to disable them.

## POST /ingestions

Send a JSON body up to **160,000 bytes**. All fields are required. Supply
1–25 documents with distinct IDs and HTTPS URLs up to 4,096 characters each.
Use direct public or signed ImageKit links on the configured host, without
credentials, custom ports, fragments or redirects. Signed links must stay
valid until the worker downloads the file.

```json
{
  "appId": "app_123",
  "documents": [
    {"documentId": "doc_1", "url": "https://ik.imagekit.io/example/menu.pdf"}
  ]
}
```

**HTTP 202 confirms dispatch only.** The JSON response maps each document
ID to an Inngest event ID. Store this mapping and mark the document queued.

```json
{
  "appId": "app_123",
  "eventIds": {"doc_1": "01JEXAMPLEEVENTID"}
}
```

### Tracking completion

Each document runs independently. A successful Inngest run returns a result
like the following **inside Inngest**.

```json
{"appId":"app_123","documentId":"doc_1","chunkCount":4,"status":"READY"}
```

FastAPI currently exposes no job status endpoint or completion callback.
To update a database automatically, Express needs a separate integration
with Inngest to track each run to completion or failure. During local development,
inspect runs in the [Inngest dashboard](http://localhost:8288). Download,
parsing and indexing failures can happen after the 202 response. Resubmit
expired links with fresh signatures.

### Worker setup

The default ImageKit hostname is `ik.imagekit.io`. Set `IMAGEKIT_HOST` to
your exact delivery host if using a custom domain.

Generate `INGESTION_ENCRYPTION_KEY` and paste the output into `.env`.
Keep it stable across workers and retries.

```powershell
uv run python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Set `INNGEST_DEV=1` locally. Start or restart the API after updating `.env`,
then run the Inngest dev server in a second terminal.

```powershell
npx.cmd --allow-scripts=inngest-cli --cache="$env:TEMP\inngest-npx" inngest-cli@latest dev -u http://127.0.0.1:8000/api/inngest
```

Keep dev mode on localhost. For Inngest Cloud set `INNGEST_DEV=0`, configure
`INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`, and register the publicly
reachable HTTPS handler at `/api/inngest`.

### Processing limits

- 1–25 unique documents per call. Each file must be at most 10 MiB.
  Supports text PDFs up to 500 pages, DOCX, UTF-8 TXT and Markdown.
  No OCR. The extracted text limit is 500,000 characters per document.
- Chunk size is 1,800 characters with 200 characters of overlap. PDF pages
  and Markdown sections retain metadata. Temporary files are removed after parsing.
- One Inngest send per request. Download URLs are encrypted in events.
  At most two concurrent jobs, one per app.
  Each Pinecone upsert sends up to 96 chunks in the appId namespace.
- Inngest saves compressed, encrypted batches from the download-and-extract
  step (4 MiB combined output limit). Each upsert is a separate step with
  two retries for transient failures. Completed steps are reused on retry.
  Stable chunk IDs overwrite prior writes if a job is submitted again.
  Partial writes may remain after failure. Use a new document ID for changed content.
  Source and vector deletion are outside this service.

Run offline tests with `uv run python -m unittest discover -s tests -v`.

