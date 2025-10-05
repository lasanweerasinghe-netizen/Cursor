from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    secret_key: str = Field(
        default="dev-secret-change-me", validation_alias="SECRET_KEY"
    )
    algorithm: str = Field(default="HS256", validation_alias="ALGORITHM")
    access_token_expire_minutes: int = Field(
        default=60, validation_alias="ACCESS_TOKEN_EXPIRE_MINUTES"
    )
    database_url: str = Field(default="sqlite:///./app.db", validation_alias="DATABASE_URL")

    class Config:
        extra = "ignore"
        env_file = ".env"
        case_sensitive = False


settings = Settings()