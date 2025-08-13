const axios = require('axios');
const asyncHandler = require('express-async-handler');
const ApiError = require('../../utils/apiError');

exports.getHomeWithCart = asyncHandler(async (req, res, next) => {
  try {
    let userId = null;
    let cartItems = [];
    let favItems = [];
    let cartProductIds = new Set();
    let favProductIds = new Set();

    // Step 1: Try to get userId from token
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (token) {
      try {
        const response = await axios.get('http://localhost:3001/auth/check', {
          headers: { Authorization: `Bearer ${token}` }
        });
        userId = response.data.data.userId; // Get userId from Auth Service
      } catch (err) {
        console.log('Invalid or missing token, proceeding as guest:', err.message);
      }
    }

    // Step 2: Get products from Product Service
    let products = [];
    try {
      const productResponse = await axios.get('http://localhost:3002/products', {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      products = productResponse.data.products || [];
    } catch (err) {
      console.error('Error fetching products from Product Service:', err.message);
      return next(new ApiError('Failed to retrieve products', 500));
    }

    // Step 3: Get cart and favorites if user is logged in
    if (userId) {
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
        cartProductIds = new Set(cartItems.map((item) => item.productId.toString()));
        favProductIds = new Set(favItems.map((item) => item.productId.toString()));
      } catch (err) {
        console.error('Error fetching cart or favorites from CartFav Service:', err.message);
        // Continue with empty cart/fav if error occurs
        cartItems = [];
        favItems = [];
      }
    }

    // Step 4: Process products
    const baseUrl = process.env.BASE_URL || 'http://localhost:3007';
    const productsWithCartAndFavStatus = products.map((product) => {
      let imageUrl = product.image;
      if (!imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
        imageUrl = `${baseUrl}/imagesaa/${imageUrl}`;
      }
      return {
        ...product,
        image: imageUrl,
        isInCart: cartProductIds.has(product._id.toString()),
        isFavorite: favProductIds.has(product._id.toString())
      };
    });

    // Sort products by code
    productsWithCartAndFavStatus.sort((a, b) => parseInt(a.code, 10) - parseInt(b.code, 10));

    // Step 5: Calculate total cart price
    const totalPrice = cartItems.reduce((acc, item) => acc + item.price, 0);

    // Step 6: Return response
    res.status(200).json({
      status: 'success',
      message: userId ? 'Home data retrieved successfully' : 'Home data retrieved successfully (no user)',
      pageTitle: 'Home',
      totalCartPrice: totalPrice,
      totalProducts: productsWithCartAndFavStatus.length,
      products: productsWithCartAndFavStatus,
      itemsInCart: cartItems,
      itemsInFav: favItems,
      ...(userId && {
        user: {
          cartItems,
          favItems
        }
      })
    });
  } catch (err) {
    console.error('Error fetching home data:', err);
    return next(new ApiError('Failed to retrieve home data', 500));
  }
});