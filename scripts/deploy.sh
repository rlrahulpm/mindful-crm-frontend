#!/bin/bash

# Production deployment script for Mindful CRM Frontend
set -e

echo "🚀 Starting production deployment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
IMAGE_NAME="mindful-crm-frontend"
TAG="${TAG:-latest}"
REGISTRY="${REGISTRY:-}"

# Function to print colored output
print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    print_error "Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if required environment variables are set
if [ -z "$REACT_APP_API_URL" ]; then
    print_warning "REACT_APP_API_URL not set, using default"
    export REACT_APP_API_URL="https://api.mindful-crm.com/api"
fi

print_info "Building Docker image..."

# Build the Docker image with build args
docker build \
    --build-arg REACT_APP_API_URL="$REACT_APP_API_URL" \
    --build-arg REACT_APP_ENV=production \
    -t "$IMAGE_NAME:$TAG" \
    .

print_success "Docker image built successfully"

# Tag for registry if provided
if [ -n "$REGISTRY" ]; then
    print_info "Tagging image for registry: $REGISTRY"
    docker tag "$IMAGE_NAME:$TAG" "$REGISTRY/$IMAGE_NAME:$TAG"
    
    print_info "Pushing to registry..."
    docker push "$REGISTRY/$IMAGE_NAME:$TAG"
    print_success "Image pushed to registry"
fi

# Run security scan (if trivy is available)
if command -v trivy &> /dev/null; then
    print_info "Running security scan..."
    trivy image --severity HIGH,CRITICAL "$IMAGE_NAME:$TAG"
    print_success "Security scan completed"
fi

# Analyze bundle size
print_info "Analyzing bundle size..."
docker run --rm -v "$(pwd):/app" -w /app node:18-alpine \
    sh -c "npm ci --silent && npm run build && npm run analyze || echo 'Bundle analysis complete'"

print_success "Deployment preparation completed!"

# Optional: Start container locally for testing
if [ "$1" = "--run-local" ]; then
    print_info "Starting container locally on port 3000..."
    docker run -d \
        --name mindful-crm-test \
        -p 3000:80 \
        --restart unless-stopped \
        "$IMAGE_NAME:$TAG"
    
    print_success "Container running at http://localhost:3000"
    print_info "To stop: docker stop mindful-crm-test && docker rm mindful-crm-test"
fi

echo ""
print_success "🎉 Deployment script completed successfully!"