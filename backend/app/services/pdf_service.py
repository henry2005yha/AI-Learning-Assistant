import os
import pdfplumber
import logging

# ── Logging setup ──────────────────────────────────────────────────────────
LOGS_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "logs")
os.makedirs(LOGS_DIR, exist_ok=True)

LOG_FILE = os.path.join(LOGS_DIR, "extracted_text.log")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
    handlers=[
        logging.FileHandler(LOG_FILE, encoding="utf-8"),
        logging.StreamHandler(),          # also echo to console
    ],
)
logger = logging.getLogger(__name__)


def extract_text_from_pdf(file_path: str) -> str:
    """
    Extract all text from a PDF using pdfplumber.

    Returns the full extracted text string, or raises RuntimeError on failure.
    Logs a per-page summary and the first 500 chars as a preview.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")

    logger.info(f"Starting extraction → {file_path}")

    all_text: list[str] = []
    try:
        with pdfplumber.open(file_path) as pdf:
            total_pages = len(pdf.pages)
            logger.info(f"  Total pages: {total_pages}")

            for page_num, page in enumerate(pdf.pages, start=1):
                text = page.extract_text() or ""
                all_text.append(text)
                logger.info(
                    f"  Page {page_num}/{total_pages} — "
                    f"{len(text)} chars extracted"
                )

    except Exception as exc:
        logger.exception(f"Failed to extract text from {file_path}: {exc}")
        raise RuntimeError(f"PDF extraction failed: {exc}") from exc

    full_text = "\n\n".join(all_text).strip()

    # Log a readable preview
    preview = full_text[:500].replace("\n", " ")
    logger.info(f"Extraction complete. Total chars: {len(full_text)}")
    logger.info(f"Preview: {preview}{'...' if len(full_text) > 500 else ''}")
    logger.info("-" * 80)

    return full_text
