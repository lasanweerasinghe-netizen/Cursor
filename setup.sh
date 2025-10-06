#!/bin/bash

echo "🚀 Setting up Train Ticket Management System..."
echo "=============================================="

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js (v14 or higher) and try again."
    exit 1
fi

# Check if MySQL is installed
if ! command -v mysql &> /dev/null; then
    echo "❌ MySQL is not installed. Please install MySQL and try again."
    exit 1
fi

echo "✅ Node.js version: $(node --version)"
echo "✅ MySQL is available"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create uploads directory
mkdir -p uploads
echo "✅ Created uploads directory"

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Creating from template..."
    cp .env.example .env 2>/dev/null || cat << EOF > .env
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=train_management

# JWT Configuration
JWT_SECRET=your_jwt_secret_here_$(date +%s)
JWT_EXPIRES_IN=24h

# Server Configuration
PORT=3000
NODE_ENV=development

# Email Configuration (for notifications)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# File Upload Configuration
MAX_FILE_SIZE=5MB
UPLOAD_PATH=./uploads
EOF
    echo "✅ Created .env file"
    echo "📝 Please edit .env file with your database credentials"
fi

# Database setup instructions
echo ""
echo "🔧 Database Setup Instructions:"
echo "1. Make sure MySQL is running"
echo "2. Update database credentials in .env file"
echo "3. Run the following commands:"
echo "   mysql -u root -p"
echo "   CREATE DATABASE train_management;"
echo "   exit"
echo "   mysql -u root -p train_management < database/schema.sql"
echo ""

# Start instructions
echo "🎯 To start the application:"
echo "   npm run dev     (for development)"
echo "   npm start       (for production)"
echo ""

echo "🌟 Setup complete! The application will be available at http://localhost:3000"
echo ""
echo "📋 Demo accounts:"
echo "   Passenger: passenger1 / password123"
echo "   Customer Service: customer_service1 / password123"
echo "   Admin: admin / password123"

read -p "Would you like to start the application now? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "🚀 Starting the application..."
    npm run dev
fi