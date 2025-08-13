const axios = require('axios');
const asyncHandler = require('express-async-handler');
const ApiError = require('../utils/apiError');

exports.getErrormodel = asyncHandler(async (req, res, next) => {
  const userId = req.user.userId;
  const token = req.headers.authorization.split(' ')[1];

  try {
    const userResponse = await axios.get(`http://localhost:3004/users/${userId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const user = userResponse.data.data;
    if (!user) {
      return next(new ApiError('User not found', 404));
    }

    console.log(`***** User from Errormodel id: ${userId} *****`);
    console.log(`***** User role Errormodel: ${user.role} *****`);

    res.status(200).json({
      status: 'success',
      isUser: userId,
      isAdmin: user.role === 'admin'
    });
  } catch (error) {
    console.error('Error in getErrormodel:', error);
    return next(new ApiError('Failed to retrieve error model data', 500));
  }
});