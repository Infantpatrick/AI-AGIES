"""Abstract base class for text embedding providers."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass
class EmbeddingResult:
    """Result from an embedding operation."""

    embeddings: list[list[float]]
    model: str
    dimensions: int
    usage: dict[str, int] = field(default_factory=dict)


class Embedder(ABC):
    """Abstract interface for text embedding providers.

    All embedding providers must implement the embed method.
    """

    @abstractmethod
    async def embed(
        self,
        texts: list[str],
    ) -> EmbeddingResult:
        """Generate embeddings for a list of texts.

        Args:
            texts: List of text strings to embed.

        Returns:
            EmbeddingResult containing the embedding vectors.
        """
        ...

    @abstractmethod
    async def embed_query(
        self,
        text: str,
    ) -> list[float]:
        """Generate an embedding for a single query text.

        Convenience method — some providers optimize query embeddings differently.

        Args:
            text: Query text to embed.

        Returns:
            Single embedding vector.
        """
        ...

    @abstractmethod
    def get_dimensions(self) -> int:
        """Return the dimensionality of the embedding vectors.

        Returns:
            Number of dimensions in the embedding vectors.
        """
        ...

    @abstractmethod
    async def health_check(self) -> bool:
        """Check if the embedding provider is available.

        Returns:
            True if the provider is reachable and operational.
        """
        ...
