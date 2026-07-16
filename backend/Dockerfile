FROM python:3.11-slim

WORKDIR /workspace

# Install system dependencies (build-essential, etc. if compilation is needed for numpy/scikit-learn)
RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

# Install dependencies, prioritizing light fallbacks if CPU builds are slow
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
