const axios = require('axios');
const asyncHandler = require('express-async-handler');
const ApiError = require('../../utils/apiError');
const Order = require('../models/Order.model');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const dotenv = require("dotenv"); dotenv.config();

// @desc    Process checkout
// @route   POST /checkout
// @access  Protected
exports.postCheckout = asyncHandler(async (req, res, next) => {
  const orderItemData = req.body;
  let usiD= req.user.userId
  console.log("the user id from protect middelware : ", usiD)
  const { userId, cartId, productId, title, image, price, amount, username, address, city, zip, country, phone, email } = req.body;

  try {
    // Step 1: Validate user
    try {
      await axios.get(`${process.env.USER_Service_URI}/users/${userId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.log('User not found in User Service:', { userId });
      return next(new ApiError('User not found', 404));
    }

    // Step 2: Validate cart item
    try {
      await axios.get(`${process.env.CART_Service_URI}/cart?order=${cartId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.log('Cart item not found in CartFav Service:', { cartId });
      return next(new ApiError('Cart item not found', 404));
    }

    // Step 3: Validate product
    try {
      const productResponse = await axios.get(`${process.env.Product_Service_URI}/products/${productId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
      if (productResponse.data.data.Quantity < amount) {
        return next(new ApiError('Insufficient product quantity', 400));
      }
    } catch (err) {
      console.log('Product not found in Product Service:', { productId });
      return next(new ApiError('Product not found', 404));
    }

    // Step 4: Send message to App Connect (assuming it's a separate service)
    // try {
    //   const Send_Node_response = await axios.post('http://localhost:7800/send-message', {
    //     userId, cartId, productId, name, image, price, amount, username, address, city, zip, country, phone, email
    //   });
    //   console.log('Message sent to App Connect:', Send_Node_response.data);
    // } catch (err) {
    //   console.error('Error sending message to App Connect:', err.message);
    //   return next(new ApiError('Failed to send message to App Connect', 500));
    // }

    // Step 5: Stripe session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: orderItemData.title,
              metadata: { product_id: orderItemData.productId, cart_id: orderItemData.cartId }
            },
            unit_amount: orderItemData.price * 100 // Stripe expects amount in cents
          },
          quantity: orderItemData.amount
        }
      ],
      mode: 'payment',
      success_url: `${process.env.BASE_URL}/succes?productId=${orderItemData.productId}&cartId=${orderItemData.cartId}&name=${encodeURIComponent(orderItemData.name)}&amount=${orderItemData.amount}&address=${encodeURIComponent(orderItemData.address)}&phone=${orderItemData.phone}&email=${encodeURIComponent(orderItemData.email)}&price=${orderItemData.price}&city=${encodeURIComponent(orderItemData.city)}&zip=${orderItemData.zip}&image=${encodeURIComponent(orderItemData.image)}&username=${encodeURIComponent(orderItemData.username)}&country=${encodeURIComponent(orderItemData.country)}`,
      cancel_url: `${process.env.BASE_URL}/error`
    });

    res.status(200).json({ url: session.url });
  } catch (err) {
    console.error('Checkout error:', err);
    return next(new ApiError('Failed to process checkout', 500));
  }
});

// @desc    Get orders by user
// @route   GET /orders
// @access  Protected
exports.getOrder = asyncHandler(async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const orders = await Order.find({ userId }).sort({ timestamp: 1 });
    res.status(200).json({
      status: 'success',
      data: orders,
      pageTitle: 'Orders'
    });
  } catch (err) {
    console.error(err);
    return next(new ApiError('Failed to get orders', 500));
  }
});

// @desc    Process successful checkout
// @route   GET /succes
// @access  Protected
exports.getsucces = asyncHandler(async (req, res, next) => {
  const orderItemData = req.query;
  const userId = req.user.userId;

  try {
    // Step 1: Validate user
    try {
      await axios.get(`${process.env.USER_Service_URI}/users/${userId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.log('User not found in User Service:', { userId });
      return next(new ApiError('User not found', 404));
    }

    // Step 2: Validate product and quantity
    let product;
    try {
      const productResponse = await axios.get(`${process.env.Product_Service_URI}/products/${orderItemData.productId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
      product = productResponse.data.data;
      if (product.Quantity < orderItemData.amount) {
        return next(new ApiError('Insufficient product quantity', 400));
      }
    } catch (err) {
      console.log('Product not found in Product Service:', { productId: orderItemData.productId });
      return next(new ApiError('Product not found', 404));
    }

    // Step 3: Deduct quantity from product
    try {
      await axios.patch(`${process.env.Product_Service_URI}/products/${orderItemData.productId}`, {
        Quantity: product.Quantity - orderItemData.amount
      }, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.error('Error updating product quantity in Product Service:', err.message);
      return next(new ApiError('Failed to update product quantity', 500));
    }

    // Step 4: Delete item from cart
    try {
      await axios.delete(`${process.env.CART_Service_URI}/cart/delete`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` },
        data: { cartId: orderItemData.cartId }
      });
    } catch (err) {
      console.error('Error deleting cart item in CartFav Service:', err.message);
      return next(new ApiError('Failed to delete cart item', 500));
    }

    // Step 5: Create a new order
    const order = new Order({
      userId,
      productId: orderItemData.productId,
      quantity: orderItemData.amount,
      status: 'success',
      total: orderItemData.amount * orderItemData.price,
      ...orderItemData,
      timestamp: Date.now()
    });
    await order.save();

    // Step 6: Update user orders in User Service
    try {
      await axios.put(`${process.env.USER_Service_URI}/users/${userId}/order`, {
        product_name: orderItemData.name,
        product_id: orderItemData.productId
      }, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
      await axios.put(`${process.env.USER_Service_URI}/users/${userId}/cart/remove`, {
        Cart_id: orderItemData.cartId
      }, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.error('Error updating user orders in User Service:', err.message);
      await Order.deleteOne({ _id: order._id }); // Rollback
      return next(new ApiError('Failed to update user orders', 500));
    }

    // Step 7: Notify App Connect
    try {
      const getRes = await axios.get('http://localhost:7800/proccess_order');
      console.log('✅ Order processed from MQ:', getRes.data);
    } catch (err) {
      console.error('❌ Failed to get from MQ:', err.message);
      return next(new ApiError('Failed to process order in MQ', 500));
    }

    res.status(200).json({ status: 'success', message: 'Order processed successfully', data: order });
  } catch (err) {
    console.error('Success processing error:', err);
    return next(new ApiError('Failed to process checkout', 500));
  }
});

// @desc    Get order details
// @route   GET /deliveryDetails
// @access  Protected
exports.getOrderVerify = asyncHandler(async (req, res, next) => {
  try {
    const cartId = req.query.order;
    let cartItem;
    try {
      const cartResponse = await axios.get(`${process.env.CART_Service_URI}/cart?order=${cartId}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
      cartItem = cartResponse.data.data[0]; // Assuming single item response
    } catch (err) {
      console.log('Cart item not found in CartFav Service:', { cartId });
      return next(new ApiError('Cart item not found', 404));
    }

    res.status(200).json({
      status: 'success',
      data: cartItem,
      pageTitle: 'Delivery Details'
    });
  } catch (err) {
    console.error(err);
    return next(new ApiError('Failed to get cart item', 500));
  }
});

// @desc    Cancel an order
// @route   POST /orders/cancel
// @access  Protected
exports.postCancel = asyncHandler(async (req, res, next) => {
  try {
    const { orderId, productId } = req.body;
    const userId = req.user.userId;

    // Check if order exists
    const order = await Order.findById(orderId);
    if (!order) {
      return next(new ApiError('Order not found', 404));
    }

    // Remove order
    await Order.findByIdAndDelete(orderId);

    // Update user orders in User Service
    try {
      await axios.put(`${process.env.USER_Service_URI}/users/${userId}/order/remove`, {
        product_id: productId
      }, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
    } catch (err) {
      console.error('Error updating user orders in User Service:', err.message);
      return next(new ApiError('Failed to update user orders', 500));
    }

    res.status(200).json({ status: 'success', message: 'Order cancelled successfully' });
  } catch (err) {
    console.error(err);
    return next(new ApiError('Failed to cancel order', 500));
  }
});