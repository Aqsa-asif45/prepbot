"""A fake AI shared by the tests, so none of them contacts a real provider."""

import pytest

from app.nlp import llm


@pytest.fixture
def ai(monkeypatch):
    """Set ai.groq and ai.gemini to lists of replies; an Exception in the list is raised."""

    class FakeAI:
        groq, gemini, calls = [], [], []

    fake = FakeAI()
    fake.calls = []

    def provider(name):
        def call(system, user, temperature, quick=False):
            fake.calls.append((name, system, user))
            reply = getattr(fake, name).pop(0)
            if isinstance(reply, Exception):
                raise reply
            return reply

        return call

    monkeypatch.setattr(llm, "call_groq", provider("groq"))
    monkeypatch.setattr(llm, "call_gemini", provider("gemini"))
    return fake
