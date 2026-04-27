import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = os.getenv("ALGORITHM")
ENVIRONMENT = os.getenv("ENVIRONMENT")
SECURE_COOKIES = ENVIRONMENT == "production"
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
