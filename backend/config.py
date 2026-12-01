from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_db_name: str = "interviewai"

    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    jwt_expires_minutes: int = 60 * 24 * 7

    cors_origin: str = "http://localhost:5173"

    llm_api_key: str = ""
    llm_model: str = "gemini-flash-lite-latest"
    llm_base_url: str = "https://generativelanguage.googleapis.com/v1beta/openai/"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
