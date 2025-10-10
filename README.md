# Fremix Server

Node.js backend server with Express and MongoDB.

## Project Structure

```
server/
├── src/
│   ├── config/         # Configuration files (database, etc.)
│   ├── controllers/    # Route controllers
│   ├── models/         # Database models
│   ├── routes/         # API routes
│   ├── middleware/     # Custom middleware
│   ├── utils/          # Utility functions
│   └── index.js        # Application entry point
├── .env                # Environment variables
├── .env.example        # Example environment variables
├── .gitignore          # Git ignore file
├── package.json        # Dependencies and scripts
└── README.md           # This file
```

## Prerequisites

- Node.js (v14 or higher)
- MongoDB (local or Atlas)
- npm or yarn

## Installation

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
   - Copy `.env.example` to `.env`
   - Update the values in `.env` with your configuration

3. Make sure MongoDB is running:
   - Local: Start MongoDB service
   - Atlas: Update `MONGODB_URI` in `.env` with your connection string

## Running the Server

Development mode (with auto-reload):
```bash
npm run dev
```

Production mode:
```bash
npm start
```

## API Endpoints

### Health Check
- `GET /api/v1/health` - Check server and database status

### Root
- `GET /` - Welcome message

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| PORT | Server port | 5000 |
| NODE_ENV | Environment (development/production) | development |
| MONGODB_URI | MongoDB connection string | mongodb://localhost:27017/fremix-db |
| JWT_SECRET | Secret key for JWT | - |
| CLIENT_URL | Frontend URL for CORS | http://localhost:3000 |

## Dependencies

### Production
- **express** - Web framework
- **mongoose** - MongoDB ODM
- **dotenv** - Environment variable management
- **cors** - Cross-origin resource sharing
- **helmet** - Security headers
- **morgan** - HTTP request logger

### Development
- **nodemon** - Auto-restart on file changes

## Best Practices Implemented

1. **Security**:
   - Helmet for security headers
   - CORS configuration
   - Environment variables for sensitive data

2. **Error Handling**:
   - Custom error handler middleware
   - Async error wrapper
   - Proper error responses

3. **Code Organization**:
   - MVC pattern
   - Separation of concerns
   - Modular structure

4. **Database**:
   - Connection handling with retry
   - Graceful shutdown
   - Schema validation

## Next Steps

1. Add authentication (JWT)
2. Create more models and routes
3. Add input validation (express-validator)
4. Add rate limiting
5. Add API documentation (Swagger)
6. Add unit and integration tests
