const express = require('express');
const { getHomeWithCart } = require('../controller/home.controller');

const router = express.Router();

router.get('/', getHomeWithCart);

module.exports = router;