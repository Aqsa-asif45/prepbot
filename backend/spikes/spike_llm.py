"""Phase 0 spike (member D): does the LLM return valid RoleConfig JSON?

Usage (from backend/, venv active, keys and model names set in .env):
    python spikes/spike_llm.py gemini
    python spikes/spike_llm.py groq

Runs 10 calls and reports how many parse and validate. Record the result in docs/spikes.md.
"""

import json
import os
import sys

from dotenv import load_dotenv
from pydantic import ValidationError

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.schemas import RoleConfig  # noqa: E402

load_dotenv()
RUNS = 10
PROMPT = """Return JSON only, with this shape:
{"role_id": str, "title": str, "source": "job_description",
 "questions": [{"id": str, "text": str, "key_points": [str]}],
 "rubric": [{"criterion": str, "description": str}]}
Create 5 interview questions and a rubric (accuracy, clarity, completeness) for this role:
Supply Chain Analyst at a mid-size retail company."""


def call_gemini():
    from google import genai

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    resp = client.models.generate_content(
        model=os.environ["GEMINI_MODEL"], contents=PROMPT,
        config={"response_mime_type": "application/json"},
    )
    return resp.text


def call_groq():
    from groq import Groq

    client = Groq(api_key=os.environ["GROQ_API_KEY"])
    resp = client.chat.completions.create(
        model=os.environ["GROQ_MODEL"],
        messages=[{"role": "user", "content": PROMPT}],
        response_format={"type": "json_object"},
    )
    return resp.choices[0].message.content


def main(provider):
    call = {"gemini": call_gemini, "groq": call_groq}[provider]
    valid = 0
    for i in range(1, RUNS + 1):
        try:
            RoleConfig.model_validate(json.loads(call()))
            valid += 1
            print(f"run {i}: valid")
        except (json.JSONDecodeError, ValidationError) as err:
            print(f"run {i}: INVALID ({type(err).__name__})")
        except Exception as err:  # rate limit, network, missing key
            print(f"run {i}: ERROR {type(err).__name__}: {err}")
    print(f"{provider}: {valid}/{RUNS} valid RoleConfig responses")


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in ("gemini", "groq"):
        sys.exit(__doc__)
    main(sys.argv[1])
