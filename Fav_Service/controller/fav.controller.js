const axios = require('axios');
const asyncHandler = require('express-async-handler');
const ApiError = require('../../utils/apiError');
const Fav = require('../models/Fav.model');
const Product = require('../models/product.Model');

// @desc    Get all favorite items for a user
// @route   GET /favorites
// @access  Protected
exports.getFavs = asyncHandler(async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const favItems = await Fav.find({ userId }).sort({ timestamp: 1 });
    res.status(200).json({
      status: 'success',
      length: favItems.length,
      data: favItems,
      message: 'Favorite items retrieved successfully'
    });
  } catch (err) {
    return next(new ApiError('Failed to retrieve favorite items', 500));
  }
});

// @desc    Add a favorite item
// @route   POST /favorites
// @access  Protected
exports.postFav = asyncHandler(async (req, res, next) => {
  try {
    const { name, price, image, productId } = req.body;
    const userId = req.user.userId;

    // Validate user by calling User Service
    try {
      await axios.get(`http://localhost:3004/users/${userId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.log('User not found in User Service:', { userId });
      return next(new ApiError('User not found', 404));
    }

    // Validate product
      let product ;
    try {
     product =  await axios.get(`http://localhost:3002/products/${productId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
      console.log("product",product.data)

    } catch (err) {
      console.log('Product not found in Product Service:', { productId });
      return next(new ApiError('Product not found', 404));
    }

    // Create favorite item
    const favData = { name, price, image, userId, productId, timestamp: Date.now() };
    const newFav = new Fav(favData);
    await newFav.save();

     let productid = newCart.productId.toString()

    try {
      await axios.put(`http://localhost:3004/users/fav`, {
        Fav_id: newFav._id,
        Userid: userId,
        action:'add',
        product_name: newFav.name,
        product_id: productid
      }, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.error('Error updating user fav in User Service:', err.message);
      await Cart.deleteOne({ _id: newFav._id }); // Rollback
      return next(new ApiError('Failed to update user fav', 500));
    }



    
    // Update user favorites in User Service
    try {
      await axios.put(`http://localhost:3004/users/${userId}/fav`, {
        Fav_id: newFav._id,
        product_name: newFav.name,
        product_id: productId
      }, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.error('Error updating user favorites in User Service:', err.message);
      await Fav.deleteOne({ _id: newFav._id }); // Rollback
      return next(new ApiError('Failed to update user favorites', 500));
    }

    res.status(201).json({
      status: 'success',
      message: 'Item added to favorites successfully',
      data: newFav
    });
  } catch (err) {
    console.error('Error adding item to favorites:', err);
    return next(new ApiError('Failed to add item to favorites', 500));
  }
});

// @desc    Delete a favorite item
// @route   DELETE /favorites/:productId
// @access  Protected
exports.deleteFav = asyncHandler(async (req, res, next) => {
  try {
    const { productId } = req.params; // Changed to params
    const userId = req.user.userId;
    const favItem = await Fav.findOne({ productId, userId });
    if (!favItem) {
      return next(new ApiError('Favorite item not found', 404));
    }

    await Fav.deleteOne({ productId, userId });

    // Update user favorites in User Service
    try {
      await axios.put(`http://localhost:3004/users/${userId}/fav/remove`, {
        product_id: productId
      }, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.error('Error updating user favorites in User Service:', err.message);
      return next(new ApiError('Failed to update user favorites', 500));
    }

    res.status(200).json({ message: 'Item removed from favorites successfully' });
  } catch (err) {
    console.error('Error removing item from favorites:', err);
    return next(new ApiError('Failed to remove item from favorites', 500));
  }
});

// @desc    Get all favorites (admin)
// @route   GET /favs
// @access  Protected (admin)
exports.getAllFavs = asyncHandler(async (req, res, next) => {
  try {
    await handlerFactory.getAll(Fav, 'Favorites')(req, res, next);
    const { documents, paginationResult } = req;
    const sortedDocuments = documents.sort((a, b) => a.code - b.code);
    res.status(200).json({
      status: 'success',
      results: sortedDocuments.length,
      paginationResult,
      products: sortedDocuments,
    });
  } catch (err) {
    console.error(err);
    next(new ApiError('Failed to retrieve Fav data', 500));
  }
});