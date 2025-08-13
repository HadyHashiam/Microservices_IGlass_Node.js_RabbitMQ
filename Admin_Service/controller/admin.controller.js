const axios = require('axios');
const asyncHandler = require('express-async-handler');
const ApiError = require('../utils/apiError');

exports.postAdd = asyncHandler(async (req, res, next) => {
  try {
    console.log('Received file:', req.file); // Log file
    console.log('Received body:', req.body);

    if (!req.file) {
      return next(new ApiError('Image file is required', 400));
    }

    const image = req.file.url; // Save image URL from upload middleware
    const token = req.headers.authorization.split(' ')[1];

    const productData = {
      code: req.body.code,
      title: req.body.title,
      price: req.body.price,
      description: req.body.description,
      category: req.body.category,
      image,
      Quantity: req.body.Quantity,
      face_shape: JSON.parse(req.body.face_shape || '[]')
    };

    // Send product data to Product Service
    try {
      const response = await axios.post('http://localhost:3002/products', productData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      res.status(201).json({
        status: 'success',
        message: 'Product added successfully',
        product: response.data.data
      });
    } catch (err) {
      console.error('Error adding product to Product Service:', err.message);
      return next(new ApiError('Failed to add product', 500));
    }
  } catch (error) {
    console.error('Error in postAdd:', error);
    return next(new ApiError('Failed to add product', 500));
  }
});