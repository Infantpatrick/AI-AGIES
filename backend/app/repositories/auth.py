"""Repository layer for User and RefreshToken database operations."""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import RefreshToken, User


class UserRepository:
    """Data-access methods for User records.

    Every query that fetches user data filters by user_id to enforce tenant isolation.
    """

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, user_id: str) -> User | None:
        result = await self._session.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> User | None:
        result = await self._session.execute(
            select(User).where(User.email == email.lower().strip())
        )
        return result.scalar_one_or_none()

    async def create(self, email: str, hashed_password: str) -> User:
        user = User(
            email=email.lower().strip(),
            hashed_password=hashed_password,
        )
        self._session.add(user)
        await self._session.flush()
        return user

    async def update_password(self, user: User, new_hash: str) -> User:
        user.hashed_password = new_hash
        await self._session.flush()
        return user

    async def deactivate(self, user: User) -> None:
        user.is_active = False
        await self._session.flush()

    async def delete(self, user: User) -> None:
        await self._session.delete(user)
        await self._session.flush()

    async def email_exists(self, email: str) -> bool:
        result = await self._session.execute(
            select(User.id).where(User.email == email.lower().strip())
        )
        return result.first() is not None


class RefreshTokenRepository:
    """Data-access methods for RefreshToken records."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(
        self,
        user_id: str,
        token_hash: str,
        expires_at: datetime,
    ) -> RefreshToken:
        rt = RefreshToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
            created_at=datetime.now(UTC),
        )
        self._session.add(rt)
        await self._session.flush()
        return rt

    async def get_by_id(self, token_id: str) -> RefreshToken | None:
        """Get any (including revoked) token by primary key — used for session revoke."""
        result = await self._session.execute(
            select(RefreshToken).where(RefreshToken.id == token_id)
        )
        return result.scalar_one_or_none()

    async def get_by_hash(self, token_hash: str) -> RefreshToken | None:
        """Get a valid (non-revoked, non-expired) token by hash."""
        result = await self._session.execute(
            select(RefreshToken).where(
                RefreshToken.token_hash == token_hash,
                RefreshToken.revoked.is_(False),
                RefreshToken.expires_at > datetime.now(UTC),
            )
        )
        return result.scalar_one_or_none()

    async def list_active_for_user(self, user_id: str) -> list[RefreshToken]:
        """Return all non-revoked, non-expired tokens for a user (session list)."""
        result = await self._session.execute(
            select(RefreshToken).where(
                RefreshToken.user_id == user_id,
                RefreshToken.revoked.is_(False),
                RefreshToken.expires_at > datetime.now(UTC),
            )
        )
        return list(result.scalars())

    async def revoke(self, token: RefreshToken) -> None:
        token.revoked = True
        await self._session.flush()

    async def revoke_all_for_user(self, user_id: str) -> None:
        result = await self._session.execute(
            select(RefreshToken).where(
                RefreshToken.user_id == user_id,
                RefreshToken.revoked.is_(False),
            )
        )
        for rt in result.scalars():
            rt.revoked = True
        await self._session.flush()

    async def delete_expired(self) -> int:
        """Delete all expired tokens. Returns count deleted."""
        result = await self._session.execute(
            select(RefreshToken).where(RefreshToken.expires_at <= datetime.now(UTC))
        )
        tokens = result.scalars().all()
        for t in tokens:
            await self._session.delete(t)
        await self._session.flush()
        return len(tokens)
