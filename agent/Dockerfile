FROM python:3.12-slim
WORKDIR /app
COPY agent/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY schema/ticket.schema.json ./schema/ticket.schema.json
COPY agent ./agent
ENV PORT=8000
EXPOSE 8000
CMD ["uvicorn", "agent.app:app", "--host", "0.0.0.0", "--port", "8000"]
