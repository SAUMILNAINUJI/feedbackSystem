const mongoose = require('mongoose');

mongoose.connect('mongodb://127.0.0.1:27017/miniproject');

const userSchema = new mongoose.Schema({
    role: String,
    branch: String,
    name: String,
    email: String,
    password: String,
    profilepic: {
        type: String,
        default: 'default.png'
    }

});
module.exports = mongoose.model('user', userSchema);