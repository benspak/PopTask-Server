const mongoose = require('mongoose');
const User = require('../models/User');
require('dotenv').config();

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

const listUsers = async () => {
  try {
    await connectDB();

    const users = await User.find({}).select('email username firstName lastName');

    console.log('👥 Users in database:');
    users.forEach((user, index) => {
      console.log(`${index + 1}. ${user.email} (${user.username}) - ${user.firstName} ${user.lastName}`);
    });

  } catch (error) {
    console.error('❌ Error listing users:', error);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
  }
};

listUsers();
