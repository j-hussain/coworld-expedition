FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /policy
COPY requirements.txt .
RUN pip install --no-cache-dir --only-binary=:all: -r requirements.txt
COPY --chmod=0444 *.py ./
# Precompile the imports used on connection under the runner's small CPU share.
RUN PYTHONDONTWRITEBYTECODE= python -c "import sys, client; assert not sys.dont_write_bytecode"
USER 65534
CMD ["python","client.py"]
