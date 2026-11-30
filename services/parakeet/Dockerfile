FROM python:3.11-slim
WORKDIR /service
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY download.py server.py ./
ENV PARAKEET_HOST=0.0.0.0 PARAKEET_DIR=/models
USER 65534:65534
CMD ["python", "server.py"]
