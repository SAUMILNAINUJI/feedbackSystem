const mongoose = require('mongoose');

mongoose.connect('mongodb://127.0.0.1:27017/miniproject');

const feedbackSchema = new mongoose.Schema({
  studentName: { type: String, required: true },
  facultyName: { type: String, required: true },
  feedback: { type: String, required: true },
  rating: { type: Number, min: 1, max: 5, required: true }
});

module.exports  = mongoose.model('feedback', feedbackSchema);

 
