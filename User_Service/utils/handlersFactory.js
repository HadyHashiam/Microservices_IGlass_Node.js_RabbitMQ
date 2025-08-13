const asyncHandler = require('express-async-handler');
const ApiError = require('./apiError');
const ApiFeatures = require('./apiFeatures');

exports.deleteOne = (Model) =>
  asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const document = await Model.findByIdAndDelete(id);

    if (!document) {
      return next(new ApiError(`No document for this id ${id}`, 404));
    }

    // Trigger "remove" event when update document
    document.remove();
    res.status(204).send();
  });

exports.updateOne = (Model) =>
  asyncHandler(async (req, res, next) => {
    const document = await Model.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });

    if (!document) {
      return next(
        new ApiError(`No document for this id ${req.params.id}`, 404)
      );
    }
    // Trigger "save" event when update document
    document.save();
    res.status(200).json({ data: document });
  });

exports.createOne = (Model) =>
  asyncHandler(async (req, res) => {
    const newDoc = await Model.create(req.body);
    res.status(201).json({ data: newDoc });
  });

exports.getOne = (Model, populationOpt) =>
  asyncHandler(async (req, res, next) => {
    const { id } = req.params;
  // console.log("the id from koko wawa :",id)
    // 1) Build query
    let query = Model.findById(id);
      // console.log("query koko wawa :",query)

    if (populationOpt) {
      query = query.populate(populationOpt);
    }
      // console.log("query ko22222 :",query)

    // 2) Execute query
    const document = await query;
// console.log(document)
    if (!document) {
      return next(new ApiError(`No document for this id ${id}`, 404));
    } 
     const docObj = document.toObject();
    if (Model.modelName === 'User') {
      delete docObj.password;
    }
    res.status(200).json({ data: docObj });
  });

exports.getAll = (Model, modelName = '') =>
  asyncHandler(async (req, res) => {
    // console.log("modelName:", modelName)

    let filter = {};
    if (req.filterObj) {
      filter = req.filterObj;
      console.log("req.filterObj :", req.filterObj);

    }
    // console.log("filter:", filter);
    // Build query
    const documentsCounts = await Model.countDocuments();
    const apiFeatures = new ApiFeatures(Model.find(filter), req.query)
      .paginate(documentsCounts)
      .filter()
      .search(modelName)
      .limitFields()
      .sort();

    // Execute query
    const { mongooseQuery, paginationResult } = apiFeatures;
    const documents = await mongooseQuery;
    // Attach data to the req object
    req.documents = documents;
    req.paginationResult = paginationResult;

    // res
    //   .status(200)
    //   .json({ results: documents.length, paginationResult, data: documents });
  });
