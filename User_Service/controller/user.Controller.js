const asyncHandler = require('express-async-handler');
const { v4: uuidv4 } = require('uuid');
const sharp = require('sharp');
const bcrypt = require('bcryptjs');
const axios = require('axios');
const factory = require('../utils/handlersFactory');
const ApiError = require('../utils/apiError');
const { uploadSingleImage } = require('../middlewares/uploadImageMiddleware');
const User = require('../models/user.Model');
const mongoose = require('mongoose');
// Upload single image
exports.uploadUserImage = uploadSingleImage('profileImg');

// Image processing
exports.resizeImage = asyncHandler(async (req, res, next) => {
  const filename = `user-${uuidv4()}-${Date.now()}.jpeg`;

  if (req.file) {
    await sharp(req.file.buffer)
      .resize(600, 600)
      .toFormat('jpeg')
      .jpeg({ quality: 95 })
      .toFile(`uploads/users/${filename}`);
    req.body.profileImg = filename;
  }
  next();
});

// @desc    Get list of users
exports.getUsers = factory.getAll(User);

// @desc    Get specific user by id
exports.getUser = factory.getOne(User);




// @desc    Create user
exports.createUser = asyncHandler(async (req, res, next) => {
  const { name, email, password, phone, profileImg, role } = req.body;
  const user = await User.create({ name, email, password, phone, profileImg, role });

  // Notify Auth Service to create tokens
  try {
    const response = await axios.post('http://localhost:3001/auth/signup', { name, email, password });
    const { accessToken } = response.data;
    res.status(201).json({ data: user, accessToken });
  } catch (err) {
    console.error('Error creating user in Auth Service:', err.message);
    await User.deleteOne({ _id: user._id }); // Rollback if Auth Service fails
    return next(new ApiError('Failed to create user in Auth Service', 500));
  }
});

// @desc    Update specific user
exports.updateUser = asyncHandler(async (req, res, next) => {
  const document = await User.findByIdAndUpdate(
    req.params.id,
    {
      name: req.body.name,
      slug: req.body.slug,
      phone: req.body.phone,
      email: req.body.email,
      profileImg: req.body.profileImg,
      role: req.body.role,
    },
    { new: true }
  );
  if (!document) {
    return next(new ApiError(`No document for this id ${req.params.id}`, 404));
  }
  res.status(200).json({ data: document });
});


// update push or delete cart item based on action to specific user 
exports.updateUserCartItem = asyncHandler(async (req, res, next) => {

  const data = req.body;
  // console.log(data)
  const {Userid,action,Cart_id,product_id} = req.body;

  let product ;
    let prodIdObj = new mongoose.Types.ObjectId(product_id);

    try {
     product =  await axios.get(`http://localhost:3002/products/${product_id}`, {
        headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
      console.log("product",product.data)

    } catch (err) {
      console.log('Product not found in Product Service:', { productid });
      return next(new ApiError('Product not found', 404));
    }
  
      const currentUser = await User.findById(Userid);
    
    if (action === 'add') {
    currentUser.Cart.push({ Cart_id: Cart_id, product_name: product.data.data.title, product_id: product.data.data._id });
    await currentUser.save();
        res.status(200).json({status: 'success', message: `UserCart Updated Successfully` ,data: currentUser.Cart });

  } else if (action === 'delete') {
    const cartIdObj = new mongoose.Types.ObjectId(Cart_id);

    console.log('type  Cart_id:', Cart_id);
    console.log('type cartIdObj:', cartIdObj);
    console.log('Current Cart:', currentUser.Cart);
        await User.updateOne(
      { _id: Userid },
      { $pull: { Cart: { Cart_id: cartIdObj } } }
    );
    const updatedUser = await User.findById(Userid);

          res.status(200).json({status: 'success', message: `UserCart Updated Successfully` ,data: updatedUser.Cart });
    }
    
    })




exports.updateUserFavItem = asyncHandler(async (req, res, next) => {
  const data = req.body;
  const {Userid,action,product_id} = req.body;
  let product ;
  let prodIdObj = new mongoose.Types.ObjectId(product_id);
  try {
    product =  await axios.get(`http://localhost:3002/products/${product_id}`, {
      headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
      });
      console.log("product",product.data)
      console.log("product_id",product_id)
      console.log("prodIdObj",prodIdObj)
      } catch (err) {
        console.log('Product not found in Product Service:', { productid });
        return next(new ApiError('Product not found', 404));
        }
        const currentUser = await User.findById(Userid);
        console.log("currentUser",currentUser)
        if (action === 'add') {
          currentUser.Fav.push({ product_id: product_id, product_name: product.data.data.title,
            product_image: product.data.data.image });
            await currentUser.save();
            res.status(200).json({status: 'success', message: `UserFav Updated Successfully` , data: currentUser.Fav });
          } else if (action === 'delete') {
            const favIdObj = new mongoose.Types.ObjectId(product_id);
            console.log('type  product_id:', product_id);
            console.log('type favIdObj:', favIdObj);
            console.log('Current Fav:', currentUser.Fav);
            await User.updateOne(
              { _id: Userid },
              { $pull: { Fav: { product_id: favIdObj } } }  
            )
            const updatedUser = await User.findById(Userid);
            res.status(200).json({status: 'success', message: `UserFav Updated Successfully` ,data: updatedUser.Fav });
         }
    
    })



// @desc    Change user password
exports.changeUserPassword = asyncHandler(async (req, res, next) => {
  const document = await User.findByIdAndUpdate(
    req.params.id,
    {
      password: await bcrypt.hash(req.body.password, 12),
      passwordChangedAt: Date.now(),
    },
    { new: true }
  );
  if (!document) {
    return next(new ApiError(`No document for this id ${req.params.id}`, 404));
  }
  res.status(200).json({ data: document });
});

// @desc    Delete specific user
exports.deleteUser = factory.deleteOne(User);

// @desc    Get logged user data
exports.getLoggedUserData = asyncHandler(async (req, res, next) => {
  req.params.id = req.user.userId; // Use userId from Auth Service
  next();
});

// @desc    Update logged user password
exports.updateLoggedUserPassword = asyncHandler(async (req, res, next) => {
  const user = await User.findByIdAndUpdate(
    req.user.userId,
    {
      password: await bcrypt.hash(req.body.password, 12),
      passwordChangedAt: Date.now(),
    },
    { new: true }
  );
  if (!user) {
    return next(new ApiError(`No document for this id ${req.user.userId}`, 404));
  }

  // Notify Auth Service to invalidate tokens
  try {
    await axios.post('http://localhost:3001/auth/logout', {}, {
      headers: { Authorization: `Bearer ${req.headers.authorization.split(' ')[1]}` }
    });
  } catch (err) {
    console.error('Error notifying Auth Service for logout:', err.message);
  }

  const accessToken = (await axios.post('http://localhost:3001/auth/signup', {
    name: user.name,
    email: user.email,
    password: req.body.password
  })).data.accessToken;

  res.status(200).json({ data: user, accessToken });
});

// @desc    Update logged user data (without password, role)
exports.updateLoggedUserData = asyncHandler(async (req, res, next) => {
  const updatedUser = await User.findByIdAndUpdate(
    req.user.userId,
    {
      name: req.body.name,
      email: req.body.email,
      phone: req.body.phone,
    },
    { new: true }
  );
  if (!updatedUser) {
    return next(new ApiError(`No document for this id ${req.user.userId}`, 404));
  }
  res.status(200).json({ data: updatedUser });
});

// @desc    Deactivate logged user
exports.deleteLoggedUserData = asyncHandler(async (req, res, next) => {
  await User.findByIdAndUpdate(req.user.userId, { active: false });
  res.status(204).json({ status: 'Success' });
});