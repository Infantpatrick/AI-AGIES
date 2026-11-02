"""Mock embedding provider for development and testing."""

from __future__ import annotations

import hashlib
import math

from app.services.embedder.base import Embedder, EmbeddingResult

_MOCK_DIMENSIONS = 384  # Common small-model dimension (e.g., all-MiniLM-L6-v2)


class MockEmbedder(Embedder):
    """Mock embedder that generates deterministic pseudo-embeddings.

    Produces consistent embeddings for the same input text, enabling
    reproducible semantic-search testing without a real model.
    """

    async def embed(
        self,
        texts: list[str],
    ) -> EmbeddingResult:
        """Generate deterministic mock embeddings for a list of texts."""
        embeddings = [self._generate_embedding(text) for text in texts]
        return EmbeddingResult(
            embeddings=embeddings,
            model="mock-embedder-v1",
            dimensions=_MOCK_DIMENSIONS,
            usage={"total_tokens": sum(len(t.split()) for t in texts)},
        )

    async def embed_query(
        self,
        text: str,
    ) -> list[float]:
        """Generate a deterministic mock embedding for a single query."""
        return self._generate_embedding(text)

    def get_dimensions(self) -> int:
        """Return the mock embedding dimensions."""
        return _MOCK_DIMENSIONS

    async def health_check(self) -> bool:
        """Mock embedder is always healthy."""
        return True

    @staticmethod
    def _generate_embedding(text: str) -> list[float]:
        """Generate a deterministic embedding from text using hashing.

        Uses SHA-256 hash of the text to seed consistent float values,
        then normalizes to unit length for cosine-similarity compatibility.
        """
        text_hash = hashlib.sha256(text.encode()).hexdigest()

        raw: list[float] = []
        for i in range(0, min(len(text_hash), _MOCK_DIMENSIONS * 2), 2):
            byte_val = int(text_hash[i : i + 2], 16)
            raw.append((byte_val - 128) / 128.0)

        # Pad to full dimensions
        while len(raw) < _MOCK_DIMENSIONS:
            idx = len(raw)
            raw.append(math.sin(idx * 0.1) * 0.5)

        # L2-normalize
        magnitude = math.sqrt(sum(x * x for x in raw))
        if magnitude > 0:
            raw = [x / magnitude for x in raw]

        return raw
