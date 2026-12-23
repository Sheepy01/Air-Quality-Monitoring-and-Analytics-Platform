FROM python:3.11

WORKDIR /app

COPY requirements.txt requirements-local.txt ./
RUN pip install -r requirements-local.txt

COPY . .

EXPOSE 8000

CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]