const express = require('express');
const axios = require('axios');
const asyncHandler = require('express-async-handler');
const { postAdd } = require('../controller/admin.controller');
const { uploadSingleImage, resizeImage } = require('../../middlewares/uploadImage');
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

// Middleware to check if user is admin
const allowedTo = (role) => asyncHandler(async (req, res, next) => {
  if (req.user.role !== role) {
    return next(new ApiError('You are not authorized to perform this action', 403));
  }
  next();
});

router.post(
  '/addproduct',
  protect,
  allowedTo('admin'),
  uploadSingleImage('image'),
  resizeImage,
  postAdd
);

module.exports = router;