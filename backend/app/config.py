import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

class Settings(BaseSettings):
    DB_HOST: str = Field(default="localhost")
    DB_PORT: int = Field(default=5432)
    DB_USER: str = Field(default="postgres")
    DB_PASSWORD: str = Field(default="postgres")
    DB_NAME: str = Field(default="financefortune")
    DATABASE_URL: str = Field(default="postgresql+asyncpg://postgres:postgres@localhost:5432/financefortune")
    
    SCRAPE_INTERVAL_SECONDS: int = Field(default=180)
    USER_AGENT_ROTATION: bool = Field(default=True)
    
    HOST: str = Field(default="127.0.0.1")
    PORT: int = Field(default=8000)
    WS_HEARTBEAT_SECONDS: int = Field(default=30)
    
    MODEL_CACHE_DIR: str = Field(default="./model_cache")
    TRAIN_EPOCHS: int = Field(default=10)
    
    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
