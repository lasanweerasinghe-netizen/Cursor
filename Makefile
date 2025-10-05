PY?=python3
PIP?=pip3
VENV=.venv

.PHONY: venv install run seed

$(VENV)/bin/activate:
	$(PY) -m venv $(VENV) || true
	. $(VENV)/bin/activate; $(PY) -m pip install --upgrade pip
	. $(VENV)/bin/activate; $(PIP) install -r requirements.txt

env: $(VENV)/bin/activate

install: env

run:
	. $(VENV)/bin/activate; uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

seed:
	. $(VENV)/bin/activate; $(PY) -m app.utils.seed
