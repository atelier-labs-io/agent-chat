#!/bin/bash

set -e
shopt -s expand_aliases

# Configurar PYTHONPATH para permitir importações sem prefixo "app."
export PYTHONPATH="${PYTHONPATH:+$PYTHONPATH:}$(pwd)"

function sync_virtual_environment() {
  echo "Syncing virtual environments..."
  uv sync --frozen --no-dev
}

function execute_production_environment() {
  AGENT_APP_WORKERS=${AGENT_APP_NUMBER_WORKERS:-4}
  uv run fastapi run main.py --port 8000 --workers $AGENT_APP_WORKERS
}

function execute_development_environment() {
  uv run fastapi dev main.py --host 0.0.0.0 --port 8000
}

sync_virtual_environment

if [ ${AGENT_APP_ENVIRONMENT} == "production" ]
then
  execute_production_environment
else
  execute_development_environment
fi
 