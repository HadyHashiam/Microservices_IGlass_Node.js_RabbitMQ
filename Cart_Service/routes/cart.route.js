const express = require('express');
const axios = require('axios');
const asyncHandler = require('express-async-handler');
const bodyParser = require('body-parser');
const { getCart, createCartItem, postSave, postDelete } = require('../controller/cart.controller');
const ApiError = require('../../utils/apiError');

const router = express.Router({ mergeParams: true });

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

// Routes
router.use(protect);
router.get('/cart', getCart);
router.post('/cart', bodyParser.urlencoded({ extended: true }), createCartItem);
router.patch('/cart/save', bodyParser.urlencoded({ extended: true }), postSave);
router.delete('/cart/delete', bodyParser.urlencoded({ extended: true }), postDelete);

module.exports = router;