FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

COPY scripts/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY scripts/generar_posiciones.py ./generar_posiciones.py

CMD ["python", "generar_posiciones.py", "--all-partidos", "--interval", "1"]
