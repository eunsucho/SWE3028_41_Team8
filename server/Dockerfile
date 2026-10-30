# 두피로그 모델 서버. 어디에 올리든(AWS, Render, Fly 등) 이 이미지 하나로 돈다.
# 빌드:  docker build -t dupilog-server .
# 실행:  docker run -p 8000:8000 --env-file .env dupilog-server
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
# 비전 팀 모델 코드·가중치를 vision/ 폴더에 두면 함께 들어간다 (ANALYZER=vision.모듈:클래스)
COPY vision ./vision

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
