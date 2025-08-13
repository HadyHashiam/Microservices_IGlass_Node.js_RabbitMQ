const handlerFactory = require('../utils/handlersFactory');
const ApiError = require('../../utils/apiError');
const Product = require('../models/product.Model');
const asyncHandler = require('express-async-handler');
const dotenv = require("dotenv"); dotenv.config();

// @desc    Create a product
// @route   POST /products
// @access  Protected (admin)
exports.CreateProduct = handlerFactory.createOne(Product);

// @desc    Get all products
// @route   GET /products
// @access  Protected
exports.GetALLProducts = asyncHandler(async (req, res, next) => {
  try {
    await handlerFactory.getAll(Product, "Products")(req, res, next);
    const { documents, paginationResult } = req;
    const sortedDocuments = documents.sort((a, b) => a.code - b.code);
    res.status(200).json({
      status: 'success',
      results: sortedDocuments.length,
      paginationResult,
      products: sortedDocuments,
    });
  } catch (err) {
    console.error('Error retrieving products:', err);
    next(new ApiError(`Failed to retrieve products: ${err.message}`, 500));
  }
});

// @desc    Get a single product
// @route   GET /products/:id
// @access  Protected (admin)
exports.GetSingleProduct = handlerFactory.getOne(Product);

// @desc    Update a product
// @route   PATCH /products/:id
// @access  Protected (admin)
exports.UpdateProduct = asyncHandler(async (req, res, next) => {
  req.body.UpdatedBy = req.user.userId; // Changed from req.user._id

  const Checkexist = await Product.findOne({
    name: req.body.name,
    _id: { $ne: req.params.id }
  });

  if (Checkexist) {
    return next(new ApiError(`Name of Product already exists`, 400));
  }

  const updatedProduct = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });

  if (!updatedProduct) {
    return next(new ApiError(`No Product found for this id ${req.params.id}`, 404));
  }

  res.status(200).json({
    status: 'success',
    message: `Product by id: ${req.params.id} Updated Successfully`,
    data: updatedProduct
  });
});

// @desc    Delete a product
// @route   DELETE /products/:id
// @access  Protected (admin)
exports.DeleteProduct = asyncHandler(async (req, res, next) => {
  const deletedProduct = await Product.findByIdAndDelete(req.params.id);

  if (!deletedProduct) {
    return next(new ApiError(`No Product found for this id ${req.params.id}`, 404));
  }

  res.status(200).json({
    status: 'success',
    message: `Product by id: ${req.params.id} Deleted Successfully`,
    data: deletedProduct
  });
});