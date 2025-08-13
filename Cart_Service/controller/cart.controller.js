const axios = require('axios');
const asyncHandler = require('express-async-handler');
const ApiError = require('../../utils/apiError');
const Cart = require('../models/Cart.model');
const Product = require('../models/product.Model');
const dotenv = require("dotenv"); dotenv.config();

// @desc    Create a cart item
// @route   POST /cart
// @access  Protected
exports.createCartItem = asyncHandler(async (req, res, next) => {
  try {
    const { name, price, amount, image, productId } = req.body;
    const userId = req.user.userId; // From protect middleware

    // Validate user by calling User Service
    try {
      await axios.get(`${process.env.USER_Service_URI}/users/${userId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.log('User not found in User Service:', { userId });
      return next(new ApiError('User not found', 404));
    }


      try {
      await axios.get(`${process.env.USER_Service_URI}/users/${userId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.log('User not found in User Service:', { userId });
      return next(new ApiError('User not found', 404));
    }
     let product ;
    try {
     product =  await axios.get(`${process.env.Product_Service_URI}/products/${productId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
      console.log("product",product.data)

    } catch (err) {
      console.log('Product not found in Product Service:', { productId });
      return next(new ApiError('Product not found', 404));
    }

    // Check if item already exists in cart
    const cart = await Cart.findOne({ productId, userId });
    if (cart) {
      console.log('Item already exists in cart:', { productId, userId });
      return next(new ApiError('Item already exists in cart', 400));
    }

    // Create cart item
    const cartItemData = { name, price, amount, image, userId, productId, timestamp: Date.now() };
    const newCart = new Cart(cartItemData);
    await newCart.save();

    // Update user cart in User Service

    let productid = newCart.productId.toString()

    try {
      await axios.put(`${process.env.USER_Service_URI}/users/cart`, {
        Cart_id: newCart._id,
        Userid: userId,
        action:'add',
        product_name: newCart.name,
        product_id: productid
      }, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.error('Error updating user cart in User Service:', err.message);
      await Cart.deleteOne({ _id: newCart._id }); // Rollback
      return next(new ApiError('Failed to update user cart', 500));
    }

    res.status(201).json({
      status: 'success',
      message: 'Item added to cart successfully',
      data: newCart,
    });
  } catch (error) {
    console.error('Create cart item error:', error);
    return next(new ApiError(`Internal Server Error: ${error.message}`, 500));
  }
});

// @desc    Get cart
// @route   GET /cart
// @access  Protected
exports.getCart = asyncHandler(async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const items = await Cart.find({ userId }).sort({ timestamp: 1 });
    let totalPrice = items.reduce((acc, item) => acc + item.price, 0);

    res.status(200).send({
      data: items,
      pageTitle: 'Cart',
      totalPrice: totalPrice
    });
  } catch (err) {
    return next(new ApiError('Failed to retrieve cart items', 500));
  }
});

// @desc    Update cart item
// @route   PATCH /cart/save
// @access  Protected
exports.postSave = asyncHandler(async (req, res, next) => {
  try {
    const { cartId, amount } = req.body;
    const userId = req.user.userId;
    const updatedCart = await Cart.findOneAndUpdate(
      { _id: cartId, userId },
      { amount, timestamp: Date.now() },
      { new: true, runValidators: true }
    );
    if (!updatedCart) {
      return next(new ApiError(`No Cart found for this id ${cartId}`, 404));
    }

    res.status(200).json({ data: updatedCart, message: 'Cart updated successfully' });
  } catch (err) {
    return next(new ApiError('Failed to update item', 500));
  }
});

// @desc    Delete cart item
// @route   DELETE /cart/delete
// @access  Protected
exports.postDelete = asyncHandler(async (req, res, next) => {
  try {
    const { cartId } = req.body;
    const userId = req.user.userId;
    const cart = await Cart.findById(cartId);
    if (!cart) {
      return next(new ApiError('Cart item not found', 404));
    }
    await Cart.findByIdAndDelete(cartId);

    // Update user cart in User Service
    try {
      await axios.put(`${process.env.USER_Service_URI}/users/${userId}/cart/remove`, {
        Cart_id: cartId
      }, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.error('Error updating user cart in User Service:', err.message);
      return next(new ApiError('Failed to update user cart', 500));
    }

    res.status(200).json({ message: 'Item removed from cart successfully' });
  } catch (err) {
    console.error(err);
    return next(new ApiError('Failed to remove item from cart', 500));
  }
});

// @desc    Get all carts (admin)
// @route   GET /carts
// @access  Protected (admin)
exports.getAllCarts = asyncHandler(async (req, res, next) => {
  try {
    await handlerFactory.getAll(Cart, 'Carts')(req, res, next);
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
    next(new ApiError('Failed to retrieve Cart data', 500));
  }
});


