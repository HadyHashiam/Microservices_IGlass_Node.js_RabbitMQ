const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');

dotenv.config({ path: '.env' });

const createAccessToken = (payload) => {
  const token = jwt.sign({ userId: payload }, process.env.JWT_SECRET_KEY, {
    expiresIn: '1m', // 1 minute for testing
  });
  console.log('Access token created:', { userId: payload, token });
  return token;
};

const createRefreshToken = (payload) => {
  const token = jwt.sign({ userId: payload }, process.env.JWT_REFRESH_SECRET_KEY, {
    expiresIn: '7d', // 7 days
  });
  console.log('Refresh token created:', { userId: payload, token });
  return token;
};

module.exports = { createAccessToken, createRefreshToken };