import logging
import json
import re
import torch
from typing import List, Dict, Optional
from transformers import AutoTokenizer, AutoModelForCausalLM

logger = logging.getLogger(__name__)

MODEL_NAME = "Qwen/Qwen2.5-1.5B-Instruct"


# =========================
# Model Manager (Singleton)
# =========================
class LLMService:
    _model = None
    _tokenizer = None

    @classmethod
    def load(cls):
        if cls._model is None:
            logger.info(f"Loading model: {MODEL_NAME}")

            device = "cuda" if torch.cuda.is_available() else "cpu"

            if device == "cuda":
                dtype = (
                    torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
                )
            else:
                dtype = torch.float32

            cls._tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)

            cls._model = AutoModelForCausalLM.from_pretrained(
                MODEL_NAME, device_map="auto", torch_dtype=dtype, low_cpu_mem_usage=True
            )

            cls._model.eval()

        return cls._model, cls._tokenizer


# =========================
# Core Generation Engine
# =========================
class Generator:
    def __init__(self):
        self.model, self.tokenizer = LLMService.load()

    def generate(self, messages: List[Dict], max_new_tokens: int = 256) -> str:

        text_input = self.tokenizer.apply_chat_template(
            messages, tokenize=False, add_generation_prompt=True
        )

        inputs = self.tokenizer([text_input], return_tensors="pt").to(self.model.device)

        with torch.no_grad():
            outputs = self.model.generate(
                **inputs,
                max_new_tokens=max_new_tokens,
                do_sample=False,
                pad_token_id=self.tokenizer.eos_token_id,
                eos_token_id=self.tokenizer.eos_token_id,
            )

        input_len = inputs["input_ids"].shape[1]
        tokens = outputs[0][input_len:]

        return self.tokenizer.decode(tokens, skip_special_tokens=True).strip()


# =========================
# Prompt Builders
# =========================
class Prompts:

    @staticmethod
    def summary(chunk: str):
        return [
            {
                "role": "system",
                "content": (
                    "You summarize educational content.\n"
                    "Rules:\n"
                    "- Max 5 sentences\n"
                    "- Focus on key ideas only\n"
                    "- No fluff or repetition\n"
                    "- No intro phrases"
                ),
            },
            {"role": "user", "content": f"Summarize:\n\n{chunk}"},
        ]

    @staticmethod
    def quiz(chunk: str, n: int):
        return [
            {
                "role": "system",
                "content": (
                    "You generate multiple-choice questions.\n"
                    "Return ONLY valid JSON.\n"
                    "No markdown. No explanation."
                ),
            },
            {
                "role": "user",
                "content": f"""
Generate {n} multiple-choice questions.

STRICT RULES:
- 4 options per question
- Only 1 correct answer
- Plausible distractors
- No duplicates

If you fail, return: []

Schema:
[
  {{
    "question": "...",
    "topic": "...",
    "options": [
      {{"text": "...", "is_correct": true}},
      ...
    ]
  }}
]

Text:
{chunk}
""",
            },
        ]


# =========================
# Utilities
# =========================
def repair_json(text: str) -> str:
    text = text.strip()
    text = re.sub(r"```json|```", "", text)

    # Fix missing closing brackets
    if text.startswith("[") and not text.endswith("]"):
        text += "]"

    # Remove trailing commas
    text = re.sub(r",\s*]", "]", text)
    text = re.sub(r",\s*}", "}", text)

    return text


def extract_json(text: str):
    text = repair_json(text)

    try:
        return json.loads(text)
    except:
        pass

    start = text.find("[")
    end = text.rfind("]")

    if start != -1 and end != -1:
        try:
            return json.loads(text[start : end + 1])
        except:
            pass

    return None


def chunk_tokens(text: str, tokenizer, max_tokens=512):
    tokens = tokenizer.encode(text)
    chunks = []

    for i in range(0, len(tokens), max_tokens):
        chunk = tokenizer.decode(tokens[i : i + max_tokens])
        chunks.append(chunk)

    return chunks


def validate_questions(items: List[Dict]) -> List[Dict]:
    valid = []

    for item in items:
        if not isinstance(item, dict):
            continue

        options = item.get("options", [])
        if len(options) != 4:
            continue

        correct = sum(opt.get("is_correct") for opt in options)
        if correct != 1:
            continue

        valid.append(
            {
                "question_text": item.get("question", ""),
                "question_type": "multiple_choice",
                "topic": item.get("topic", "General"),
                "options": options,
            }
        )

    return valid


# =========================
# High-Level Features
# =========================
class NLPipeline:
    def __init__(self):
        self.generator = Generator()
        self.tokenizer = self.generator.tokenizer

    # -------- SUMMARY --------
    def summarize(self, text: str) -> str:
        if not text.strip():
            return "No text provided."

        chunks = chunk_tokens(text, self.tokenizer, 512)
        partials = []

        for chunk in chunks:
            try:
                output = self.generator.generate(
                    Prompts.summary(chunk), max_new_tokens=150
                )
                partials.append(output)
            except Exception as e:
                logger.error(f"Summary error: {e}")

        # Final compression pass
        if len(partials) > 1:
            combined = " ".join(partials)
            return self.generator.generate(
                Prompts.summary(combined), max_new_tokens=150
            )

        return partials[0] if partials else ""

    # -------- QUESTIONS --------
    def generate_questions(self, text: str, max_q=5) -> List[Dict]:
        if not text.strip():
            return []

        for attempt in range(3):  # 🔥 retry 3 times
            try:
                output = self.generator.generate(
                    Prompts.quiz(text, max_q), max_new_tokens=800
                )

                logger.info(f"[Attempt {attempt+1}] RAW OUTPUT:\n{output}")

                parsed = extract_json(output)

                if isinstance(parsed, list):
                    validated = validate_questions(parsed)

                    if validated:
                        return validated[:max_q]

            except Exception as e:
                logger.error(f"Question error: {e}")

        return []
