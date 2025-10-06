# Train Ticket Management System - Customer Concern Management Module

A comprehensive web-based system for managing customer concerns, refunds, and train updates in a train ticket management system. This module provides efficient concern handling, quick issue resolution, refund processing, and real-time updates to ensure passenger satisfaction.

## 🚀 Features

### For Passengers
- **Concern Submission**: Submit various types of concerns (booking issues, refund requests, train delays, etc.)
- **Real-time Updates**: Receive live updates on train status and delays
- **Booking Management**: View booking history and details
- **Feedback System**: Submit feedback and ratings for services
- **Profile Management**: Update personal information and preferences

### For Customer Service Executives
- **Concern Management**: View, assign, and manage customer concerns
- **Refund Processing**: Process and approve refund requests
- **Real-time Dashboard**: Monitor system status and performance metrics
- **Train Updates**: Manage and update train status information
- **Customer Communication**: Respond to customer messages and concerns
- **Performance Tracking**: Monitor resolution times and customer satisfaction

### System Features
- **Real-time Communication**: WebSocket-based real-time updates
- **Role-based Access Control**: Different interfaces for passengers and executives
- **Responsive Design**: Mobile-friendly interface
- **Secure Authentication**: JWT-based authentication system
- **Data Validation**: Comprehensive input validation and error handling
- **Real-time Notifications**: Instant updates for new concerns and status changes

## 🏗️ Architecture

### Backend (Node.js + Express)
- **RESTful API**: Well-structured API endpoints
- **MongoDB**: NoSQL database for flexible data storage
- **Socket.io**: Real-time communication
- **JWT Authentication**: Secure user authentication
- **Input Validation**: Express-validator for data validation
- **Rate Limiting**: Protection against abuse

### Frontend (React + Material-UI)
- **React 18**: Modern React with hooks
- **Material-UI**: Professional UI components
- **React Router**: Client-side routing
- **React Query**: Data fetching and caching
- **Socket.io Client**: Real-time communication
- **Form Validation**: React Hook Form for form management

## 📁 Project Structure

```
train-ticket-management-system/
├── backend/
│   ├── models/           # Database models
│   │   ├── User.js
│   │   ├── Concern.js
│   │   ├── Refund.js
│   │   ├── TrainUpdate.js
│   │   ├── Booking.js
│   │   └── Feedback.js
│   ├── routes/           # API routes
│   │   ├── auth.js
│   │   ├── concerns.js
│   │   ├── refunds.js
│   │   ├── trainUpdates.js
│   │   ├── bookings.js
│   │   ├── feedback.js
│   │   └── dashboard.js
│   ├── middleware/       # Custom middleware
│   │   └── auth.js
│   ├── server.js         # Main server file
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/   # Reusable components
│   │   │   ├── Layout.js
│   │   │   └── ProtectedRoute.js
│   │   ├── contexts/     # React contexts
│   │   │   ├── AuthContext.js
│   │   │   └── SocketContext.js
│   │   ├── pages/        # Page components
│   │   │   ├── Login.js
│   │   │   ├── Register.js
│   │   │   ├── Dashboard.js
│   │   │   ├── Concerns.js
│   │   │   ├── CreateConcern.js
│   │   │   ├── ConcernDetails.js
│   │   │   ├── Refunds.js
│   │   │   ├── TrainUpdates.js
│   │   │   ├── Bookings.js
│   │   │   ├── Feedback.js
│   │   │   └── Profile.js
│   │   ├── services/     # API services
│   │   │   ├── api.js
│   │   │   ├── authService.js
│   │   │   ├── concernService.js
│   │   │   ├── refundService.js
│   │   │   ├── trainUpdateService.js
│   │   │   ├── bookingService.js
│   │   │   ├── feedbackService.js
│   │   │   └── dashboardService.js
│   │   ├── App.js
│   │   └── index.js
│   └── package.json
└── README.md
```

## 🚀 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/IT24100442/TrainSystem.git
   cd TrainSystem
   ```

2. **Install dependencies**
   ```bash
   # Install root dependencies
   npm install
   
   # Install backend dependencies
   cd backend
   npm install
   
   # Install frontend dependencies
   cd ../frontend
   npm install
   ```

3. **Environment Setup**
   ```bash
   # Copy environment file
   cp backend/.env.example backend/.env
   
   # Edit the environment variables
   nano backend/.env
   ```

   Update the following variables in `backend/.env`:
   ```env
   NODE_ENV=development
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/train_system
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRE=7d
   CLIENT_URL=http://localhost:3000
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USER=your_email@gmail.com
   EMAIL_PASS=your_app_password
   ```

4. **Start MongoDB**
   ```bash
   # Make sure MongoDB is running
   mongod
   ```

5. **Run the application**
   ```bash
   # From the root directory
   npm run dev
   
   # Or run separately:
   # Backend (Terminal 1)
   cd backend && npm run dev
   
   # Frontend (Terminal 2)
   cd frontend && npm start
   ```

6. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update user profile

### Concerns
- `POST /api/concerns` - Create new concern
- `GET /api/concerns` - Get concerns (with filters)
- `GET /api/concerns/:id` - Get specific concern
- `PUT /api/concerns/:id/assign` - Assign concern to executive
- `PUT /api/concerns/:id/status` - Update concern status
- `POST /api/concerns/:id/messages` - Add message to concern

### Refunds
- `POST /api/refunds` - Create refund request
- `GET /api/refunds` - Get refunds (with filters)
- `GET /api/refunds/:id` - Get specific refund
- `PUT /api/refunds/:id/approve` - Approve refund
- `PUT /api/refunds/:id/reject` - Reject refund
- `PUT /api/refunds/:id/process` - Process refund

### Train Updates
- `GET /api/train-updates` - Get train updates
- `GET /api/train-updates/:trainNumber` - Get specific train update
- `POST /api/train-updates` - Create/update train information
- `PUT /api/train-updates/:trainNumber/status` - Update train status
- `POST /api/train-updates/:trainNumber/announcements` - Add announcement

### Bookings
- `GET /api/bookings` - Get user bookings
- `GET /api/bookings/:bookingId` - Get specific booking

### Feedback
- `POST /api/feedback` - Submit feedback
- `GET /api/feedback` - Get feedback (with filters)
- `PUT /api/feedback/:id/status` - Update feedback status
- `POST /api/feedback/:id/response` - Add response to feedback

### Dashboard
- `GET /api/dashboard/stats` - Get dashboard statistics
- `GET /api/dashboard/concerns/priority` - Get priority concerns
- `GET /api/dashboard/performance` - Get performance metrics
- `GET /api/dashboard/trends` - Get trends data

## 🎯 Usage

### For Passengers

1. **Register/Login**: Create an account or login with existing credentials
2. **Submit Concern**: 
   - Go to "Concerns" → "New Concern"
   - Select your booking
   - Choose concern type and priority
   - Provide detailed description
3. **Track Status**: View your concerns and their current status
4. **Communicate**: Exchange messages with customer service executives
5. **View Bookings**: Access your booking history and details
6. **Submit Feedback**: Rate services and provide feedback

### For Customer Service Executives

1. **Login**: Access the executive dashboard
2. **Manage Concerns**:
   - View all concerns in the dashboard
   - Assign concerns to yourself
   - Update concern status
   - Communicate with passengers
3. **Process Refunds**:
   - Review refund requests
   - Approve or reject refunds
   - Process approved refunds
4. **Update Train Information**:
   - Manage train status updates
   - Add announcements
   - Monitor delays and cancellations
5. **Monitor Performance**: Track resolution times and customer satisfaction

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Role-based Access Control**: Different permissions for passengers and executives
- **Input Validation**: Comprehensive validation on both client and server
- **Rate Limiting**: Protection against API abuse
- **CORS Configuration**: Proper cross-origin resource sharing setup
- **Helmet Security**: Security headers for Express.js

## 📱 Real-time Features

- **Live Updates**: Real-time concern status updates
- **Instant Messaging**: Real-time communication between passengers and executives
- **Train Status**: Live train updates and announcements
- **Notifications**: Instant notifications for new concerns and updates

## 🧪 Testing

```bash
# Run backend tests
cd backend
npm test

# Run frontend tests
cd frontend
npm test
```

## 🚀 Deployment

### Backend Deployment
1. Set up MongoDB Atlas or local MongoDB instance
2. Configure environment variables
3. Deploy to Heroku, AWS, or your preferred platform
4. Set up PM2 for process management

### Frontend Deployment
1. Build the React application
2. Deploy to Netlify, Vercel, or your preferred platform
3. Configure environment variables for API endpoints

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👥 Team

- **IT24100442** - Project Lead & Full-stack Developer

## 📞 Support

For support, email support@trainsystem.com or create an issue in the repository.

## 🔮 Future Enhancements

- [ ] Mobile application (React Native)
- [ ] Advanced analytics and reporting
- [ ] Integration with external train APIs
- [ ] Automated ticket generation
- [ ] Multi-language support
- [ ] Advanced notification system
- [ ] Machine learning for concern classification
- [ ] Integration with payment gateways

---

**Note**: This is a comprehensive Customer Concern Management module for a Train Ticket Management System. The system is designed to handle passenger concerns efficiently while providing customer service executives with the tools they need to resolve issues quickly and maintain high service quality.