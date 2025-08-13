const multer = require("multer");
const sharp = require("sharp");
const { v2: cloudinary } = require("cloudinary");
const ApiError = require("../../utils/apiError");

// 🟢 إعداد Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// 🟢 تخزين الصورة في الذاكرة عشان نرفعها بعد كده
const multerStorage = multer.memoryStorage();

// 🟢 فلتر لقبول الصور فقط
const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image")) {
    cb(null, true);
  } else {
    cb(new ApiError("Only images are allowed", 400), false);
  }
};

const upload = multer({ storage: multerStorage, fileFilter: multerFilter });

// 🟢 رفع الصورة إلى Cloudinary بعد التعديل
exports.uploadSingleImage = (fieldName) => upload.single(fieldName);

exports.resizeImage = async (req, res, next) => {
  if (!req.file) return next();

  try {
    const buffer = await sharp(req.file.buffer)
      .resize(700, 376) // ✅ ضبط الحجم
      .toFormat("jpeg") // ✅ تحويلها إلى JPEG لضغط الحجم
      .toBuffer();

    // 🟢 رفع الصورة إلى Cloudinary
    cloudinary.uploader.upload_stream(
      { folder: "products" },
      (error, result) => {
        if (error) {
          console.error("Cloudinary Upload Error:", error);
          return next(new ApiError("Failed to upload image to Cloudinary", 500));
        }

        req.file.filename = result.public_id; // 🟢 حفظ الـ ID في Cloudinary
        req.file.url = result.secure_url; // 🟢 حفظ رابط الصورة

        next();
      }
    ).end(buffer);
  } catch (error) {
    console.error("Image processing error:", error);
    next(new ApiError("Failed to process image", 500));
  }
};