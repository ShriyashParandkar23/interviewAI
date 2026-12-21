import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from database import interviews_collection, users_collection
from llm import langfuse
from routers import auth, interview, jobs, resume, roles

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
# httpx logs full request URLs at INFO, which would leak OAuth access tokens
# (e.g. Google userinfo ?access_token=...) into the server logs.
for noisy in ("httpx", "httpx2"):
    logging.getLogger(noisy).setLevel(logging.WARNING)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await users_collection.create_index("email", unique=True)
    await interviews_collection.create_index("user_id")
    yield
    # Send any buffered traces before the process exits.
    langfuse.shutdown()


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.cors_origin],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.include_router(roles.router)
app.include_router(auth.router)
app.include_router(interview.router)
app.include_router(resume.router)
app.include_router(jobs.router)


@app.get("/")
async def root():
    return {"message": "Hello World"}


def main():
    print("Hello from backend!")


if __name__ == "__main__":
    main()
