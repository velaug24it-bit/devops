const bcrypt = require('bcryptjs');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const logActivity = require('../utils/activityLogger');
const { ApiError } = require('../middleware/errorMiddleware');
const {
  REFRESH_COOKIE_NAME,
  signAccessToken,
  signRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
  verifyRefreshToken,
} = require('../utils/generateToken');

/**
 * @desc    Register a new user account
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    role: 'developer',
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  setRefreshCookie(res, refreshToken);

  await logActivity({
    userId: user._id,
    action: 'USER_REGISTERED',
    description: `${user.name} registered a new DevOpsPulse account.`,
    resourceType: 'Auth',
    resourceId: user._id,
  });

  res.status(201).json({
    success: true,
    message: 'Account registered successfully',
    accessToken,
    user: user.toJSON(),
  });
});

/**
 * @desc    Authenticate user and issue access + HttpOnly refresh token
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  setRefreshCookie(res, refreshToken);

  res.status(200).json({
    success: true,
    message: 'Logged in successfully',
    accessToken,
    user: user.toJSON(),
  });
});

/**
 * @desc    Refresh access token using HttpOnly refresh cookie
 * @route   POST /api/auth/refresh
 * @access  Public (Cookie-based)
 */
const refreshSession = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!token) {
    throw new ApiError(401, 'No active session found. Please log in.');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch (error) {
    clearRefreshCookie(res);
    throw new ApiError(401, 'Session expired. Please log in again.');
  }

  if (decoded.type !== 'refresh') {
    clearRefreshCookie(res);
    throw new ApiError(401, 'Invalid session token.');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    clearRefreshCookie(res);
    throw new ApiError(401, 'User account no longer exists.');
  }

  const accessToken = signAccessToken(user);
  const nextRefreshToken = signRefreshToken(user);
  setRefreshCookie(res, nextRefreshToken);

  res.status(200).json({
    success: true,
    accessToken,
    user: user.toJSON(),
  });
});

/**
 * @desc    Log out user and clear HttpOnly refresh cookie
 * @route   POST /api/auth/logout
 * @access  Public
 */
const logout = asyncHandler(async (req, res) => {
  clearRefreshCookie(res);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});

/**
 * @desc    Get currently authenticated user profile
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
  });
});

/**
 * @desc    Update logged-in user's profile name
 * @route   PUT /api/auth/profile
 * @access  Private
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { name } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { name },
    { new: true, runValidators: true }
  );

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    user,
  });
});

/**
 * @desc    Change logged-in user's password
 * @route   PUT /api/auth/password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  const salt = await bcrypt.genSalt(12);
  user.passwordHash = await bcrypt.hash(newPassword, salt);
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password changed successfully',
  });
});

module.exports = {
  register,
  login,
  refreshSession,
  logout,
  getMe,
  updateProfile,
  changePassword,
};
