#!/bin/bash

echo "🗄️  Setting up local PostgreSQL database for development..."

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null; then
    echo "❌ PostgreSQL is not installed. Please install it first:"
    echo "   macOS: brew install postgresql"
    echo "   Ubuntu: sudo apt-get install postgresql postgresql-contrib"
    exit 1
fi

# Check if PostgreSQL service is running
if ! pg_isready -q; then
    echo "⚠️  PostgreSQL service is not running. Starting it..."
    if command -v brew &> /dev/null; then
        brew services start postgresql
    else
        sudo systemctl start postgresql
    fi
    sleep 2
fi

# Create database and user
echo "📊 Creating database and user..."

# Create user (ignore error if user already exists)
createuser -s user 2>/dev/null || echo "User 'user' already exists"

# Create database (ignore error if database already exists)
createdb -O user inventory_db 2>/dev/null || echo "Database 'inventory_db' already exists"

# Set password for user
psql -c "ALTER USER \"user\" PASSWORD 'password';" postgres 2>/dev/null || echo "Password already set"

echo "✅ Database setup complete!"
echo "📋 Connection details:"
echo "   Host: localhost"
echo "   Port: 5432"
echo "   Database: inventory_db"
echo "   User: user"
echo "   Password: password"
echo ""
echo "🔗 Connection URL: postgresql://user:password@localhost:5432/inventory_db"