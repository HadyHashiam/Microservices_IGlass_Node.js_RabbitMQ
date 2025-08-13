const express = require('express');
const mongoose = require('mongoose');
const dotenv = require("dotenv"); dotenv.config();
const morgan = require('morgan');
const cors = require('cors');
const compression = require('compression');
const userRoute = require('./routes/user.Route');
const globalError = require('./middlewares/errorMiddleware');
const dbConnection = require('./config/database');
const ApiError = require('../utils/apiError');
const cookieParser = require('cookie-parser');

dotenv.config({ path: './.env' });

const app = express();

// Connect to MongoDB
dbConnection();

// Middlewares
// app.use(cors({
//   origin: 'http://localhost:4200',
//   methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
//   allowedHeaders: ['Content-Type', 'Authorization'],
//   credentials: true
// }));
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());


if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
  console.log(`mode: ${process.env.NODE_ENV}`);
}

// Routes
app.use('/users', userRoute);

// Handle invalid routes
// app.all('*', (req, res, next) => {
//   next(new ApiError(`Can't find this route: ${req.originalUrl}`, 400));
// });

// Global error handling middleware
app.use(globalError);

// Start server
const PORT = process.env.USER_PORT || 3004;
app.listen(PORT, () => {
  console.log(`User Service running on port ${PORT}`);
});

// Handle unhandled rejections
process.on('unhandledRejection', (err) => {
  console.error(`UnhandledRejection Errors: ${err.name} | ${err.message}`);
  process.exit(1);
});