#!/bin/sh

echo "🚀 Starting Inventory Management Backend..."

# Wait for database to be ready
echo "⏳ Waiting for database connection..."
until pg_isready -h postgres -p 5432 -U inventory_user; do
  echo "Database is unavailable - sleeping"
  sleep 2
done

echo "✅ Database is ready!"

# Run database migrations/push
echo "📊 Setting up database schema..."
npx prisma db push --accept-data-loss

# Seed the database with sample data
echo "🌱 Seeding database with sample data..."
npm run db:seed

# Start the application
echo "🎉 Starting the application..."
exec npm start