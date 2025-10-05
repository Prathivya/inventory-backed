# AI-Powered Inventory Management System - Backend API

A comprehensive, production-ready backend API for inventory management with real-time capabilities, built with Node.js, TypeScript, Express, Prisma, and PostgreSQL.

## 🚀 Features

- **RESTful API** with comprehensive endpoints
- **Real-time updates** via WebSocket connections
- **JWT Authentication** with refresh tokens
- **Role-based authorization** (Owner, Manager, Staff)
- **Advanced analytics** and reporting
- **Automated alert system** for low stock and expiry
- **Multi-store support**
- **Rate limiting** and security middleware
- **Comprehensive logging** and monitoring
- **Database migrations** with Prisma
- **Type-safe** development with TypeScript

## 🛠️ Tech Stack

- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL 15+
- **ORM**: Prisma
- **Cache**: Redis
- **Real-time**: Socket.IO
- **Authentication**: JWT
- **Validation**: Zod
- **Logging**: Winston
- **Security**: Helmet, CORS, Rate Limiting

## 📋 Prerequisites

- Node.js 18 or higher
- PostgreSQL 15 or higher
- Redis (optional, for caching and sessions)
- npm or yarn

## 🔧 Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your configuration:
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/inventory_db"
   REDIS_URL="redis://localhost:6379"
   JWT_SECRET="your-super-secret-jwt-key"
   JWT_REFRESH_SECRET="your-refresh-secret-key"
   PORT=3001
   NODE_ENV="development"
   CORS_ORIGIN="http://localhost:3000"
   ```

4. **Set up the database**
   ```bash
   # Generate Prisma client
   npm run db:generate
   
   # Push database schema
   npm run db:push
   
   # Seed the database with sample data
   npm run db:seed
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

The API will be available at `http://localhost:3001`

## 📚 API Documentation

### Base URL
```
http://localhost:3001/v1
```

### Authentication
All protected endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

### Main Endpoints

#### Authentication
- `POST /auth/login` - User login
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - User logout
- `GET /auth/me` - Get current user info

#### Products
- `GET /products` - Get products with filtering and pagination
- `GET /products/:id` - Get product details
- `POST /products` - Create new product
- `PUT /products/:id` - Update product
- `DELETE /products/:id` - Delete product
- `POST /products/:id/stock/adjust` - Adjust stock levels
- `GET /products/:id/stock/history` - Get stock movement history

#### Sales
- `POST /sales` - Record a new sale
- `GET /sales` - Get sales history with filtering

#### Analytics
- `GET /analytics/dashboard` - Get dashboard analytics
- `GET /analytics/sales/trends` - Get detailed sales trends

#### Alerts
- `GET /alerts` - Get alerts with filtering
- `PUT /alerts/:id/read` - Mark alert as read
- `PUT /alerts/read-all` - Mark all alerts as read
- `DELETE /alerts/:id` - Dismiss alert

#### Categories & Suppliers
- `GET /categories` - Get all categories
- `POST /categories` - Create new category
- `GET /suppliers` - Get all suppliers
- `POST /suppliers` - Create new supplier

### WebSocket Events

Connect to `ws://localhost:3001` with JWT token for real-time updates:

- `stock_updated` - Product stock level changed
- `alert_created` - New alert generated
- `sale_recorded` - New sale recorded
- `product_updated` - Product information updated

## 🗄️ Database Schema

The system uses the following main entities:

- **Stores** - Multi-tenant store management
- **Users** - User accounts with role-based access
- **Products** - Product catalog with stock tracking
- **Categories** - Product categorization
- **Suppliers** - Supplier management
- **Sales** - Sales transaction records
- **Stock Movements** - Complete audit trail of stock changes
- **Alerts** - Automated notifications and alerts
- **User Sessions** - JWT refresh token management

## 🔐 Security Features

- **JWT Authentication** with access and refresh tokens
- **Role-based Authorization** (Owner, Manager, Staff)
- **Rate Limiting** (100 requests/minute per IP)
- **CORS Protection** with configurable origins
- **Helmet.js** for security headers
- **Input Validation** with Zod schemas
- **SQL Injection Prevention** via Prisma ORM
- **Password Hashing** with bcrypt (12 salt rounds)

## 📊 Monitoring & Logging

- **Structured Logging** with Winston
- **Request Logging** with correlation IDs
- **Error Tracking** with stack traces
- **Performance Metrics** for response times
- **WebSocket Connection Stats**
- **Health Check Endpoint** at `/v1/health`

## 🚀 Deployment

### Docker Deployment

1. **Build the Docker image**
   ```bash
   docker build -t inventory-api .
   ```

2. **Run with Docker Compose**
   ```bash
   docker-compose up -d
   ```

### Production Environment

1. **Build the application**
   ```bash
   npm run build
   ```

2. **Start the production server**
   ```bash
   npm start
   ```

### Environment Variables for Production

```env
NODE_ENV=production
DATABASE_URL=postgresql://user:password@db-host:5432/inventory_db
REDIS_URL=redis://redis-host:6379
JWT_SECRET=your-production-jwt-secret
JWT_REFRESH_SECRET=your-production-refresh-secret
CORS_ORIGIN=https://your-frontend-domain.com
LOG_LEVEL=info
```

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## 📝 Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema to database
- `npm run db:migrate` - Run database migrations
- `npm run db:studio` - Open Prisma Studio
- `npm run db:seed` - Seed database with sample data
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint issues

## 📈 Performance

- **Response Time**: < 200ms for 95% of requests
- **Database Queries**: Optimized with proper indexing
- **Caching**: Redis caching for frequently accessed data
- **Connection Pooling**: Prisma connection pooling
- **Rate Limiting**: Prevents API abuse

## 🔄 Real-time Features

The API supports real-time updates via WebSocket connections:

- **Stock Updates**: Live inventory changes
- **Alert Notifications**: Instant low stock alerts
- **Sales Updates**: Real-time sales notifications
- **Multi-user Sync**: Changes visible across all connected clients

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new features
5. Run the test suite
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:

- Check the API documentation at `http://localhost:3001`
- Review the logs for error details
- Use the health check endpoint for system status
- Monitor WebSocket connections for real-time issues

## 🔧 Troubleshooting

### Common Issues

1. **Database Connection Failed**
   - Check PostgreSQL is running
   - Verify DATABASE_URL in .env
   - Ensure database exists

2. **Redis Connection Failed**
   - Redis is optional for development
   - Check REDIS_URL if using Redis
   - Rate limiting will fall back gracefully

3. **JWT Token Issues**
   - Verify JWT_SECRET is set
   - Check token expiration times
   - Ensure proper Authorization header format

4. **WebSocket Connection Issues**
   - Verify JWT token in connection
   - Check CORS configuration
   - Monitor connection logs

### Performance Optimization

- Enable Redis for production caching
- Use database read replicas for analytics
- Implement CDN for static assets
- Monitor and optimize slow queries
- Use connection pooling for high load