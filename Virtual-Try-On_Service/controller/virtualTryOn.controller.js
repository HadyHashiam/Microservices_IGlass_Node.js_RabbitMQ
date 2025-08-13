const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const asyncHandler = require('express-async-handler');
const ApiError = require('../../utils/apiError');

const linksForWomen = {
  Heart: process.env.HEART_FOR_WOMEN,
  Oblong: process.env.OBLOBG_FOR_WOMEN,
  Oval: process.env.OVAL_FOR_WOMEN,
  Round: process.env.ROUND_FOR_WOMEN,
  Square: process.env.SQUARE_FOR_WOMEN
};

const linksForMen = {
  Heart: process.env.HEART_FOR_MEN,
  Oblong: process.env.OBLOBG_FOR_MEN,
  Oval: process.env.OVAL_FOR_MEN,
  Round: process.env.ROUND_FOR_MEN,
  Square: process.env.SQUARE_FOR_MEN
};

const faceShapeMap = {
  '0': 'Heart',
  '1': 'Oblong',
  '2': 'Oval',
  '3': 'Round',
  '4': 'Square'
};

const modelPath = path.join(__dirname, '../../testmodel.py');
const photoPath = path.join(__dirname, '../../runs/detect/predict/labels/photo.txt');

exports.postRunDetection = asyncHandler(async (req, res, next) => {
  const userId = req.user.userId; // From protect middleware
  const pythonProcess = spawn('python', [modelPath]);

  pythonProcess.on('close', async (code) => {
    if (code === 0) {
      console.log('Python script executed successfully');
      try {
        fs.readFile(photoPath, 'utf8', (err, data) => {
          if (err) {
            console.error('Error reading prediction file:', err);
            return next(new ApiError('Error reading prediction file', 500));
          }
          const lines = data.split('\n');
          const classId = lines[0].split(' ')[0];
          const faceShape = faceShapeMap[classId] || 'Unknown';
          console.log('Prediction value:', faceShape);
          return getRunDetection(req, res, faceShape);
        });
      } catch (err) {
        console.error('Error reading prediction file:', err);
        return next(new ApiError('Error reading prediction file', 500));
      }
    } else {
      console.error('Error executing Python script');
      return next(new ApiError('Error executing Python script', 500));
    }
  });
});

const getRunDetection = asyncHandler(async (req, res, faceShape) => {
  try {
    const userId = req.user.userId;
    const token = req.headers.authorization.split(' ')[1];

    // Get products from Product Service
    let products = [];
    try {
      const productResponse = await axios.get(`http://localhost:3002/products?face_shape=${faceShape}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      products = productResponse.data.products || [];
    } catch (err) {
      console.error('Error fetching products from Product Service:', err.message);
      return next(new ApiError('Error fetching products', 500));
    }

    // Get cart and favorites from CartFav Service
    let cartItems = [];
    let favItems = [];
    try {
      const [cartResponse, favResponse] = await Promise.all([
        axios.get(`http://localhost:3005/cart?userId=${userId}`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`http://localhost:3005/favorites?userId=${userId}`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      cartItems = cartResponse.data.data || [];
      favItems = favResponse.data.data || [];
    } catch (err) {
      console.error('Error fetching cart or favorites from CartFav Service:', err.message);
      // Continue with empty cart/fav if error occurs
      cartItems = [];
      favItems = [];
    }

    // Process cart and favorite items
    const cartProductIds = new Set(cartItems.map((item) => item.productId.toString()));
    const favProductIds = new Set(favItems.map((item) => item.productId.toString()));
    const productsWithCartAndFavStatus = products.map((product) => ({
      ...product,
      isInCart: cartProductIds.has(product._id.toString()),
      isFavorite: favProductIds.has(product._id.toString())
    }));

    const hrefButtonForMen = linksForMen[faceShape] || '';
    const hrefButtonForWomen = linksForWomen[faceShape] || '';

    res.status(200).json({
      status: 'success',
      length: productsWithCartAndFavStatus.length,
      products: productsWithCartAndFavStatus,
      userId,
      classId: faceShape,
      hrefButtonForMen,
      hrefButtonForWomen
    });
  } catch (error) {
    console.error('Error in getRunDetection:', error);
    return next(new ApiError('Error processing detection results', 500));
  }
});