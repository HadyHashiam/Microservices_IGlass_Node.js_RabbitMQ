const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const asyncHandler = require('express-async-handler');
const User = require('../models/user.Model');
const RefreshToken = require('../models/RefreshToken.model');
const ApiError = require('../utils/apiError');
const { createAccessToken, createRefreshToken } = require('../utils/createToken');
const sendEmail = require('../utils/sendEmail');
const { refreshAccessToken, getUserIdFromToken } = require('../utils/auth');

// @desc    Post Signup
// @route   POST /auth/signup
// @access  Public
exports.postSignup = asyncHandler(async (req, res, next) => {
  // 1- Create user
  const user = await User.create({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
  });

  // 2- Generate tokens
  const accessToken = createAccessToken(user._id);
  const refreshToken = createRefreshToken(user._id);

  // 3- Save Refresh Token in database
  const refreshTokenDoc = new RefreshToken({
    token: refreshToken,
    userId: user._id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
  });
  await refreshTokenDoc.save();

  // 4- Set tokens in cookies
  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 1000, // 5 minutes for testing
  });
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  console.log('User signed up, accessToken and refreshToken generated:', { userId: user._id });
  res.status(201).json({ data: user, accessToken });
});

// @desc    Post Login
// @route   POST /auth/login
// @access  Public
exports.postLogin = asyncHandler(async (req, res, next) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
    return next(new ApiError('Incorrect email or password', 401));
  }
  const userObj = user.toObject();
  delete userObj.password;

  // 1- Clear old cookies
  res.clearCookie('accessToken');
  res.clearCookie('refreshToken');

  // 2- Generate new tokens
  const accessToken = createAccessToken(user._id);
  const refreshToken = createRefreshToken(user._id);

  // 3- Save Refresh Token in database
  const refreshTokenDoc = new RefreshToken({
    token: refreshToken,
    userId: user._id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
  });
  await refreshTokenDoc.save();

  // 4- Set tokens in cookies
  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 1000, // 5 minutes for testing
  });
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  console.log('User logged in, accessToken and refreshToken generated:', { userId: user._id });
  res.status(200).json({ data: userObj, accessToken });
});

// @desc    Refresh Access Token
// @route   POST /auth/refresh-token
// @access  Public
exports.refreshToken = asyncHandler(async (req, res, next) => {
  const refreshToken = req.cookies.refreshToken;
  if (!refreshToken) {
    console.log('No refresh token provided in cookies');
    return next(new ApiError('No refresh token provided', 401));
  }

  try {
    const userId = await refreshAccessToken(refreshToken, res);
    res.status(200).json({ accessToken: res.cookies.accessToken });
  } catch (err) {
    next(err);
  }
});

// @desc    Logout
// @route   POST /auth/logout
// @access  Public
exports.PostLogout = asyncHandler(async (req, res, next) => {
  const refreshToken = req.cookies.refreshToken;
  if (refreshToken) {
    await RefreshToken.deleteOne({ token: refreshToken });
    console.log('Refresh token deleted from database:', { refreshToken });
  }

  res.clearCookie('accessToken', { httpOnly: true, secure: process.env.NODE_ENV === 'production' });
  res.clearCookie('refreshToken', { httpOnly: true, secure: process.env.NODE_ENV === 'production' });

  console.log('User logged out successfully');
  res.status(200).json({ status: 'success', message: 'Logged out successfully' });
});

// @desc    Test Cookie
// @route   GET /auth/test-cookie
// @access  Protected
exports.TestCookie = asyncHandler(async (req, res, next) => {
  try {
    const token = req.cookies.accessToken; // Changed from 'token' to 'accessToken'
    if (!token) {
      return res.status(401).json({ message: 'No token found in cookies' });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
    const userId = decoded.userId;
    res.json({ message: 'Token is valid', userId, token });
  } catch (err) {
    res.status(401).json({ message: 'Invalid token', error: err.message });
  }
});

// @desc    Check if user is authenticated
// @route   GET /auth/check
// @access  Public
exports.checkAuth = asyncHandler(async (req, res, next) => {
  try {
    const userId = await getUserIdFromToken(req, res, next);
    if (!userId) {
      console.log('No userId returned from getUserIdFromToken');
      return next(new ApiError('Unable to authenticate user', 401));
    }
    const user = await User.findById(userId).select('name email role');
    if (!user) {
      console.log('User not found:', { userId });
      return next(new ApiError('User not found', 404));
    }
    console.log('User authenticated successfully:', { userId });
    res.status(200).json({ status: 'success', data: { userId, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    console.error('Check auth error:', err);
    next(err);
  }
});

// @desc    Protect routes
// @access  Private
exports.protect = asyncHandler(async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    return next(new ApiError('You are not logged in. Please log in to get access to this route.', 401));
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
  } catch (err) {
    return next(new ApiError('Invalid token. Please log in again.', 401));
  }

  const currentUser = await User.findById(decoded.userId);
  if (!currentUser) {
    return next(new ApiError('The user that belongs to this token does no longer exist.', 401));
  }

  if (currentUser.passwordChangedAt) {
    const passChangedTimestamp = parseInt(currentUser.passwordChangedAt.getTime() / 1000, 10);
    if (passChangedTimestamp > decoded.iat) {
      return next(new ApiError('User recently changed their password. Please log in again.', 401));
    }
  }

  req.user = currentUser;
  next();
});

// @desc    Authorization (User Permissions)
exports.allowedTo = (...roles) => asyncHandler(async (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new ApiError('You are not allowed to access this route', 403));
  }
  next();
});

// @desc    Forgot password
// @route   POST /auth/forgotPassword
// @access  Public
exports.forgotPassword = asyncHandler(async (req, res, next) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) {
    return next(new ApiError(`There is no user with that email ${req.body.email}`, 404));
  }

  const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
  const hashedResetCode = crypto.createHash('sha256').update(resetCode).digest('hex');

  user.passwordResetCode = hashedResetCode;
  user.passwordResetExpires = Date.now() + 10 * 60 * 1000;
  user.passwordResetVerified = false;
  await user.save();

  const message = `Hi ${user.name},\n We received a request to reset the password on your account. \n ${resetCode} \n Enter this code to complete the reset. \n Thanks for helping us keep your account secure.`;
  try {
    await sendEmail({
      email: user.email,
      subject: 'Your password reset code (valid for 10 min)',
      message,
    });
  } catch (err) {
    user.passwordResetCode = undefined;
    user.passwordResetExpires = undefined;
    user.passwordResetVerified = undefined;
    await user.save();
    return next(new ApiError('There is an error in sending email', 500));
  }

  res.status(200).json({ status: 'Success', message: 'Reset code sent to email' });
});

// @desc    Verify password reset code
// @route   POST /auth/verifyResetCode
// @access  Public
exports.verifyPassResetCode = asyncHandler(async (req, res, next) => {
  const hashedResetCode = crypto.createHash('sha256').update(req.body.resetCode).digest('hex');
  const user = await User.findOne({
    passwordResetCode: hashedResetCode,
    passwordResetExpires: { $gt: Date.now() },
  });
  if (!user) {
    return next(new ApiError('Reset code invalid or expired', 400));
  }

  user.passwordResetVerified = true;
  await user.save();

  res.status(200).json({ status: 'Success' });
});

// @desc    Reset password
// @route   PUT /auth/resetPassword
// @access  Public
exports.resetPassword = asyncHandler(async (req, res, next) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) {
    return next(new ApiError(`There is no user with email ${req.body.email}`, 404));
  }

  if (!user.passwordResetVerified) {
    return next(new ApiError('Reset code not verified', 400));
  }

  user.password = req.body.newPassword;
  user.passwordResetCode = undefined;
  user.passwordResetExpires = undefined;
  user.passwordResetVerified = undefined;
  await user.save();

  const accessToken = createAccessToken(user._id);
  res.status(200).json({ accessToken });
});