"""Asks an LLM for JSON and checks the reply (NFR-07).

Order: Groq, one retry on Groq, then Gemini. Raises LLMUnavailable if all of them fail.
"""

import logging
import os
from typing import TypeVar

from pydantic import BaseModel

logger = logging.getLogger(__name__)
GROQ_TIMEOUT_S = 15
GEMINI_TIMEOUT_S = 25  # took 12.5 s in our own test
Reply = TypeVar("Reply", bound=BaseModel)


class LLMUnavailable(Exception):
    """No provider returned a usable reply."""


def call_groq(system: str, user: str, temperature: float) -> str:
    from groq import Groq

    client = Groq(api_key=os.environ["GROQ_API_KEY"], timeout=GROQ_TIMEOUT_S, max_retries=0)
    reply = client.chat.completions.create(
        model=os.environ["GROQ_MODEL"],
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        response_format={"type": "json_object"},
        temperature=temperature,
    )
    return reply.choices[0].message.content or ""


def call_gemini(system: str, user: str, temperature: float) -> str:
    from google import genai

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"], http_options={"timeout": GEMINI_TIMEOUT_S * 1000})
    reply = client.models.generate_content(
        model=os.environ["GEMINI_MODEL"],
        contents=user,
        config={
            "system_instruction": system,
            "response_mime_type": "application/json",
            "temperature": temperature,
        },
    )
    return reply.text or ""


def ask_json(system: str, user: str, reply_type: type[Reply], temperature: float = 1) -> Reply:
    """Returns the first reply that matches reply_type. Keep untrusted text in `user` only."""
    for name, call in (("groq", call_groq), ("groq", call_groq), ("gemini", call_gemini)):
        try:
            return reply_type.model_validate_json(call(system, user, temperature))
        except Exception as err:  # network, rate limit, missing key, bad JSON or wrong shape
            # Only the error type is logged: the message can contain the user's text.
            logger.warning("LLM call to %s failed: %s", name, type(err).__name__)
    raise LLMUnavailable
