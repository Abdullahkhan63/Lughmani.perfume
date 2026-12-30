const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');
require('dotenv').config();
const { runMigrations } = require('./migrations/setup');
const { initSocket } = require('./services/realtimeService');

const authRoutes = require('./routes/auth');
const categoryRoutes = require('./routes/categories');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const contactRoutes = require('./routes/contact');
const reviewRoutes = require('./routes/reviews');
const settingsRoutes = require('./routes/settings');
const mediaRoutes = require('./routes/media');

// Admin routes
const adminAuthRoutes = require('./routes/adminAuth');
const adminProductRoutes = require('./routes/adminProducts');
const adminCategoryRoutes = require('./routes/adminCategories');
const adminOrderRoutes = require('./routes/adminOrders');
const adminCustomerRoutes = require('./routes/adminCustomers');
const adminDashboardRoutes = require('./routes/adminDashboard');
const adminNotificationRoutes = require('./routes/adminNotifications');

const cookieParser = require('cookie-parser');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Serve uploaded product images
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

// Customer API Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/media', mediaRoutes);

// Admin API Routes
app.use('/api/admin/auth', adminAuthRoutes);
app.use('/api/admin/products', adminProductRoutes);
app.use('/api/admin/categories', adminCategoryRoutes);
app.use('/api/admin/orders', adminOrderRoutes);
app.use('/api/admin/customers', adminCustomerRoutes);
app.use('/api/admin/dashboard', adminDashboardRoutes);
app.use('/api/admin/notifications', adminNotificationRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Global JSON error handler (catches Multer file size/type errors cleanly as JSON)
app.use((err, req, res, next) => {
  if (!err) return next();
  console.error('Unhandled server error:', err.message);
  const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : (err.status || 400);
  const msg = err.code === 'LIMIT_FILE_SIZE'
    ? 'Image file is too large. Please upload an image under 15MB.'
    : (err.message || 'Server error.');
  res.status(status).json({ error: msg });
});

// Start server
async function start() {
  try {
    await runMigrations();
    initSocket(server);

    server.listen(PORT, () => {
      console.log(`\n🚀 Lughmani Perfumes API + Socket.IO running on http://localhost:${PORT}`);
      console.log(`   Health check: http://localhost:${PORT}/api/health`);
      console.log(`   Admin API:    http://localhost:${PORT}/api/admin\n`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    console.log('\n💡 Make sure SQL Server is running and the database "Lughmani Perfume" exists.');
    console.log('   Connection: DESKTOP-A4N6QB4 (Windows Authentication)\n');
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

module.exports = { app, server, start };
