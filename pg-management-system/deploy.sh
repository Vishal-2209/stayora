#!/bin/bash
# deploy.sh
# Deployment script for PGPulse

set -e

echo "Starting deployment process..."

# 1. Pull the latest code from the main branch
echo "Pulling latest code from git..."
git pull origin main

# 2. Rebuild and restart the Docker containers in detached mode
echo "Building and restarting Docker containers..."
docker-compose up --build -d

# 3. Clean up dangling images to save disk space
echo "Cleaning up dangling Docker images..."
docker image prune -f

echo "Deployment completed successfully!"
