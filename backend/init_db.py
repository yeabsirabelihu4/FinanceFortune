import asyncio
import sys
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

# Import settings and db functions
from app.config import settings
from app.db import init_db

async def create_database_if_not_exists():
    # Construct postgres default DB URL to check/create the financefortune database
    db_name = settings.DB_NAME
    default_url = f"postgresql+asyncpg://{settings.DB_USER}:{settings.DB_PASSWORD}@{settings.DB_HOST}:{settings.DB_PORT}/postgres"
    
    print(f"Connecting to {default_url} to check for database '{db_name}'...")
    
    engine = create_async_engine(default_url, isolation_level="AUTOCOMMIT")
    async with engine.connect() as conn:
        result = await conn.execute(text(f"SELECT 1 FROM pg_database WHERE datname = '{db_name}'"))
        exists = result.scalar()
        
        if not exists:
            print(f"Database '{db_name}' does not exist. Creating...")
            await conn.execute(text(f"CREATE DATABASE {db_name}"))
            print(f"Database '{db_name}' created successfully.")
        else:
            print(f"Database '{db_name}' already exists.")
            
    await engine.dispose()

async def main():
    try:
        await create_database_if_not_exists()
        print("Initializing tables and seeding data...")
        await init_db()
        print("Database initialization completed successfully!")
    except Exception as e:
        print(f"Error initializing database: {e}", file=sys.stderr)
        print("Please check if PostgreSQL is running and credentials in backend/.env are correct.", file=sys.stderr)

if __name__ == "__main__":
    asyncio.run(main())
