.PHONY: help build up down restart logs clean dev prod backend frontend db bash status logs-backend logs-frontend logs-postgres exec-backend exec-frontend exec-postgres health

# Default target
help:
	@echo "Agent Chat - Docker Commands"
	@echo ""
	@echo "Available commands:"
	@echo "  build     - Build all Docker images"
	@echo "  ps        - List all running containers"
	@echo "  up        - Start all services"
	@echo "  down      - Stop all services"
	@echo "  restart   - Restart all services"
	@echo "  logs      - Show logs from all services"
	@echo "  clean     - Clean up containers, images and volumes"
	@echo "  dev       - Start development environment"
	@echo "  prod      - Start production environment with proxy"
	@echo "  backend   - Build and start only backend services"
	@echo "  frontend  - Build and start only frontend"
	@echo "  db        - Start only database"
	@echo "  bash      - Open bash shell in backend container"
	@echo "  status    - Show status of all services"
	@echo "  logs-backend    - Show logs for backend service"
	@echo "  logs-frontend   - Show logs for frontend service"
	@echo "  logs-postgres   - Show logs for postgres service"
	@echo "  exec-backend    - Execute command in backend container"
	@echo "  exec-frontend   - Execute command in frontend container"
	@echo "  exec-postgres   - Execute command in postgres container"
	@echo "  health    - Check health of services"
	

# Build all images
build:
	docker-compose build --no-cache

# Start all services
up:
	docker-compose up -d

# Stop all services
down:
	docker-compose down

# Restart all services
restart: down up

# Show logs
logs:
	docker-compose logs -f

# Clean up everything
clean:
	docker-compose down -v --rmi all --remove-orphans
	docker system prune -f

# Development mode (without proxy)
dev:
	docker-compose up -d postgres backend frontend

# Production mode (with proxy)
prod:
	docker-compose --profile proxy up -d

# Backend only
backend:
	docker-compose up -d postgres backend

# Frontend only
frontend:
	docker-compose up -d frontend

# Database only
db:
	docker-compose up -d postgres

# Bash into backend container
bash:
	docker-compose exec backend bash

# Check services status
status:
	docker-compose ps

# View logs for specific service
logs-backend:
	docker-compose logs -f backend

logs-frontend:
	docker-compose logs -f frontend

logs-postgres:
	docker-compose logs -f postgres

# Execute commands inside containers
exec-backend:
	docker-compose exec backend /bin/bash

exec-frontend:
	docker-compose exec frontend /bin/sh

exec-postgres:
	docker-compose exec postgres psql -U agent_chat_user -d agent_chat

# Health check
health:
	@echo "Checking services health..."
	@curl -f http://localhost:8000/health && echo "✅ Backend OK" || echo "❌ Backend FAIL"
	@curl -f http://localhost:3000/health && echo "✅ Frontend OK" || echo "❌ Frontend FAIL"

ps:
	docker-compose ps


socat:
	socat TCP-LISTEN:8091,fork TCP:192.168.22.16:8000