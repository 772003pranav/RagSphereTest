from types import SimpleNamespace

from app.services.retrieval.reranker_service import RerankerService


class DummyClient:
    def __init__(self):
        self.chat = SimpleNamespace(
            completions=SimpleNamespace(
                create=self._create
            )
        )

    def _create(self, **kwargs):
        return SimpleNamespace(
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(
                        content='{"score": 0.9, "reason": "very relevant"}'
                    )
                )
            ]
        )


def test_rerank_uses_gpt_score_when_available(monkeypatch):
    service = RerankerService()
    service.client = DummyClient()
    service.model = "test-deployment"

    scored_chunks = []

    def fake_score_chunk(query, chunk_text):
        scored_chunks.append((query, chunk_text))
        return 0.9

    monkeypatch.setattr(
        RerankerService,
        "_score_chunk",
        fake_score_chunk,
        raising=False,
    )

    chunk = SimpleNamespace(chunk_id="42", text="Azure OpenAI GPT reranking")

    results = service.rerank(
        query="What is Azure OpenAI reranking?",
        chunks=[chunk],
        fused_results=[{"chunk_id": "42", "score": 1.0}],
        top_k=1,
    )

    assert len(results) == 1
    assert results[0]["chunk"] is chunk
    assert scored_chunks == [("What is Azure OpenAI reranking?", "Azure OpenAI GPT reranking")]
    assert results[0]["score"] > 1.0
