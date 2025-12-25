#!/bin/bash

# Steel Browser - One-Click Startup Script
# Version: 1.0.0
# Description: Easy startup script for Steel Browser with multiple deployment options

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
STEEL_API_PORT=3000
STEEL_UI_PORT=5173
STEEL_CDP_PORT=9223
DOCKER_IMAGE="ghcr.io/steel-dev/steel-browser"
LOG_FILE="steel-startup.log"

# Print colored message
print_message() {
    echo -e "${BLUE}[Steel Browser]${NC} $1"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check system requirements
check_requirements() {
    print_message "Checking system requirements..."
    
    # Check Docker
    if command_exists docker; then
        print_success "Docker is installed"
    else
        print_error "Docker is not installed. Please install Docker first."
        print_message "Visit: https://docs.docker.com/get-docker/"
        exit 1
    fi
    
    # Check Docker Compose
    if command_exists docker-compose || docker compose version >/dev/null 2>&1; then
        print_success "Docker Compose is available"
    else
        print_error "Docker Compose is not available"
        exit 1
    fi
    
    # Check if ports are available
    check_port $STEEL_API_PORT "API"
    check_port $STEEL_UI_PORT "UI"
    check_port $STEEL_CDP_PORT "CDP Debugger"
    
    print_success "All requirements satisfied"
}

# Check if port is available
check_port() {
    local port=$1
    local service=$2
    
    if command_exists lsof; then
        if lsof -i :$port >/dev/null 2>&1; then
            print_warning "Port $port ($service) is already in use"
        else
            print_success "Port $port ($service) is available"
        fi
    elif command_exists netstat; then
        if netstat -tuln | grep -q ":$port "; then
            print_warning "Port $port ($service) is already in use"
        else
            print_success "Port $port ($service) is available"
        fi
    else
        print_warning "Cannot check port $port (lsof/netstat not available)"
    fi
}

# Pull latest Docker images
pull_docker_images() {
    print_message "Pulling latest Docker images..."
    
    if docker pull $DOCKER_IMAGE:latest 2>&1 | tee -a $LOG_FILE; then
        print_success "Docker images pulled successfully"
    else
        print_warning "Failed to pull Docker images, using local cache"
    fi
}

# Start with Docker Compose (production)
start_docker() {
    print_message "Starting Steel Browser with Docker Compose..."
    
    # Create necessary directories
    mkdir -p .cache
    mkdir -p logs
    mkdir -p exports
    
    # Start services
    if docker-compose up -d 2>&1 | tee -a $LOG_FILE; then
        print_success "Services started successfully"
    else
        # Try with docker compose (newer version)
        if docker compose up -d 2>&1 | tee -a $LOG_FILE; then
            print_success "Services started successfully"
        else
            print_error "Failed to start services with Docker Compose"
            exit 1
        fi
    fi
    
    show_status
}

# Start development environment
start_dev() {
    print_message "Starting Steel Browser in development mode..."
    
    # Check Node.js
    if ! command_exists node; then
        print_error "Node.js is not installed. Required for development mode."
        print_message "Please install Node.js 22 or higher"
        exit 1
    fi
    
    # Check npm
    if ! command_exists npm; then
        print_error "npm is not installed"
        exit 1
    fi
    
    # Install dependencies if needed
    if [ ! -d "node_modules" ]; then
        print_message "Installing dependencies..."
        npm install 2>&1 | tee -a $LOG_FILE
    fi
    
    # Start development servers
    print_message "Starting API and UI servers..."
    npm run dev 2>&1 | tee -a $LOG_FILE &
    
    local pid=$!
    print_success "Development servers started (PID: $pid)"
    print_message "Press Ctrl+C to stop"
    
    # Wait for user interrupt
    wait $pid
}

# Start with single Docker container
start_docker_single() {
    print_message "Starting Steel Browser with single Docker container..."
    
    if docker run -d \
        --name steel-browser \
        -p $STEEL_API_PORT:3000 \
        -p $STEEL_CDP_PORT:9223 \
        -v $(pwd)/.cache:/app/.cache \
        $DOCKER_IMAGE:latest 2>&1 | tee -a $LOG_FILE; then
        print_success "Container started successfully"
        show_status_single
    else
        print_error "Failed to start container"
        exit 1
    fi
}

# Show status for Docker Compose
show_status() {
    echo ""
    print_message "=== Steel Browser Status ==="
    
    # Check API
    if curl -s http://localhost:$STEEL_API_PORT/v1/health >/dev/null 2>&1; then
        print_success "API is running at: http://localhost:$STEEL_API_PORT"
        print_success "API Documentation: http://localhost:$STEEL_API_PORT/documentation"
    else
        print_warning "API is starting... (may take a moment)"
    fi
    
    # Check UI
    if curl -s http://localhost:$STEEL_UI_PORT >/dev/null 2>&1; then
        print_success "UI is running at: http://localhost:$STEEL_UI_PORT"
    else
        print_warning "UI is starting... (may take a moment)"
    fi
    
    print_success "CDP Debugger: http://localhost:$STEEL_CDP_PORT"
    
    echo ""
    print_message "=== Useful Commands ==="
    echo "View logs:              docker-compose logs -f"
    echo "Stop services:          docker-compose down"
    echo "View API documentation: http://localhost:3000/documentation"
    echo "Access UI:              http://localhost:5173"
    echo ""
    print_message "To stop Steel Browser, run: ./start.sh --stop"
}

# Show status for single container
show_status_single() {
    echo ""
    print_message "=== Steel Browser Status ==="
    
    print_success "Container is running: steel-browser"
    print_success "API: http://localhost:$STEEL_API_PORT"
    print_success "UI: http://localhost:$STEEL_API_PORT/ui"
    print_success "CDP Debugger: http://localhost:$STEEL_CDP_PORT"
    
    echo ""
    print_message "=== Useful Commands ==="
    echo "View logs:              docker logs -f steel-browser"
    echo "Stop container:         docker stop steel-browser"
    echo "Remove container:       docker rm steel-browser"
    echo "View API documentation: http://localhost:3000/documentation"
    echo ""
}

# Stop services
stop_services() {
    print_message "Stopping Steel Browser services..."
    
    # Try Docker Compose first
    if [ -f "docker-compose.yml" ]; then
        if docker-compose down 2>&1 | tee -a $LOG_FILE; then
            print_success "Docker Compose services stopped"
        elif docker compose down 2>&1 | tee -a $LOG_FILE; then
            print_success "Docker Compose services stopped"
        fi
    fi
    
    # Stop single container if exists
    if docker ps -a --format '{{.Names}}' | grep -q '^steel-browser$'; then
        docker stop steel-browser 2>&1 | tee -a $LOG_FILE
        docker rm steel-browser 2>&1 | tee -a $LOG_FILE
        print_success "Single container stopped and removed"
    fi
    
    # Kill any remaining Node processes
    pkill -f "npm run dev" 2>/dev/null || true
    
    print_success "All services stopped"
}

# Clean up resources
cleanup() {
    print_message "Cleaning up resources..."
    
    stop_services
    
    # Remove Docker images
    read -p "Remove Docker images? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        docker rmi $DOCKER_IMAGE:latest 2>&1 | tee -a $LOG_FILE || true
        print_success "Docker images removed"
    fi
    
    # Remove volumes
    read -p "Remove Docker volumes? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        docker volume rm $(docker volume ls -q | grep steel) 2>/dev/null || true
        print_success "Docker volumes removed"
    fi
    
    print_success "Cleanup completed"
}

# Show help
show_help() {
    echo "Steel Browser - One-Click Startup Script"
    echo ""
    echo "Usage: ./start.sh [OPTION]"
    echo ""
    echo "Options:"
    echo "  (no option)    Start with Docker Compose (production)"
    echo "  --dev          Start development environment (Node.js required)"
    echo "  --single       Start with single Docker container"
    echo "  --stop         Stop all running services"
    echo "  --cleanup      Stop services and clean up resources"
    echo "  --status       Show current status"
    echo "  --help         Show this help message"
    echo ""
    echo "Examples:"
    echo "  ./start.sh              # Start production environment"
    echo "  ./start.sh --dev        # Start development environment"
    echo "  ./start.sh --single     # Start single container"
    echo "  ./start.sh --stop       # Stop all services"
    echo ""
    echo "Environment:"
    echo "  API:          http://localhost:3000"
    echo "  UI:           http://localhost:5173 (dev) or http://localhost:3000/ui (prod)"
    echo "  Documentation: http://localhost:3000/documentation"
    echo ""
}

# Main function
main() {
    # Create log file
    > $LOG_FILE
    
    print_message "========================================"
    print_message "    Steel Browser Startup Script"
    print_message "========================================"
    
    case "${1:-}" in
        --dev)
            check_requirements
            start_dev
            ;;
        --single)
            check_requirements
            pull_docker_images
            start_docker_single
            ;;
        --stop)
            stop_services
            ;;
        --cleanup)
            cleanup
            ;;
        --status)
            show_status
            ;;
        --help|-h)
            show_help
            ;;
        *)
            check_requirements
            pull_docker_images
            start_docker
            ;;
    esac
}

# Handle script interruption
trap 'echo ""; print_message "Interrupted. Stopping..."; stop_services; exit 0' INT

# Run main function
main "$@"
