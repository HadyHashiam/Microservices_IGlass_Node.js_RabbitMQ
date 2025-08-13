const express = require('express');
const axios = require('axios');
const asyncHandler = require('express-async-handler');
const bodyParser = require('body-parser');
const { getOrder, getOrderVerify, getsucces, postCheckout, postCancel } = require('../controller/order.controller');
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

// Routes
// router.use(protect);
router.get('/orders', getOrder);
router.get('/deliveryDetails', getOrderVerify);
router.get('/succes', getsucces);
router.post("/checkout",protect, (req, res, next) => {
  console.log("Request body:", req.body);
  next();
}, postCheckout);


// router.post("/webhook", (req, res, next) => {
//   console.log("Convert req to RawBody for ../webhook");
//   next();
// },
//   bodyParser.raw({ type: "application/json" }), // This keeps `req.body` as a Buffer  
//   orderController.handleWebhook
// );





router.delete('/orders/cancel', bodyParser.urlencoded({ extended: true }), postCancel);

module.exports = router;

