const express = require('express');
const axios = require('axios');
const asyncHandler = require('express-async-handler');
const {
  CreateProduct,
  GetALLProducts,
  GetSingleProduct,
  UpdateProduct,
  DeleteProduct
} = require('../controller/product.controller');
const ApiError = require('../../utils/apiError');

const router = express.Router();

// Protect middleware to verify token with Auth Service
const protect = asyncHandler(async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    return next(new ApiError('You are not logged in. Please log in to get access.', 401));
  }

  try {
    const response = await axios.get('http://localhost:3001/auth/check', {
      headers: { Authorization: `Bearer ${token}` }
    });
    req.user = response.data.data; // { userId, name, email, role }
    next();
  } catch (err) {
    console.error('Error verifying token with Auth Service:', err.message);
    return next(new ApiError('Invalid token. Please log in again.', 401));
  }
});

// Admin middleware
const allowedTo = (...roles) => asyncHandler(async (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new ApiError('You are not allowed to access this route', 403));
  }
  next();
});

// Routes
// router.use(protect);
router.post('/', allowedTo('admin'), CreateProduct);
router.get('/', GetALLProducts);
router.get('/:id', GetSingleProduct);
router.patch('/:id', allowedTo('admin'), UpdateProduct);
router.delete('/:id', allowedTo('admin'), DeleteProduct);

module.exports = router;