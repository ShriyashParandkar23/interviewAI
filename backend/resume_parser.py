import io
import logging

logger = logging.getLogger("interviewai.resume_parser")

MAX_RESUME_TEXT_CHARS = 6000

DOCX_CONTENT_TYPE = (
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
)


def extract_resume_text(contents: bytes, content_type: str, filename: str) -> str:
    name = filename.lower()
    try:
        if content_type == "application/pdf" or name.endswith(".pdf"):
            text = _extract_pdf_text(contents)
        elif content_type == DOCX_CONTENT_TYPE or name.endswith(".docx"):
            text = _extract_docx_text(contents)
        else:
            logger.warning(
                "No text extraction available for resume type: %s", content_type
            )
            return ""
    except Exception:
        logger.exception("Failed to extract text from resume %s", filename)
        return ""

    text = " ".join(text.split())
    return text[:MAX_RESUME_TEXT_CHARS]


def _extract_pdf_text(contents: bytes) -> str:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(contents))
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def _extract_docx_text(contents: bytes) -> str:
    from docx import Document

    document = Document(io.BytesIO(contents))
    return "\n".join(p.text for p in document.paragraphs)
