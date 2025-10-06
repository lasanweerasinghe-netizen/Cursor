# Train Ticket Management System - Customer Concern Management Module

A comprehensive web-based Train Ticket Management System with a focus on Customer Concern Management. This system enables efficient handling of customer complaints, refund processing, and real-time train information updates.

## 🚀 Features

### Customer Concern Management
- **Submit Concerns**: Passengers can submit various types of concerns (booking issues, refunds, complaints, feedback)
- **Real-time Tracking**: Track concern status from submission to resolution
- **Priority Management**: Categorize concerns by priority (Low, Medium, High, Urgent)
- **Message Threading**: Conversational interface between customers and support staff
- **Status Updates**: Open, In Progress, Resolved, Closed status tracking

### Refund Processing
- **Automated Calculation**: Smart refund calculation based on cancellation timing
- **Multi-stage Approval**: Request → Approval → Processing → Completion workflow
- **Processing Fees**: Automatic calculation of processing fees based on cancellation timing
- **Bank Integration Ready**: Structure for bank details and transaction tracking

### Train Information System
- **Real-time Updates**: Live train status updates and delays
- **Search Functionality**: Search trains by source/destination stations
- **Schedule Management**: View train schedules and availability
- **Status Notifications**: Automatic notifications for train updates

### Customer Review System
- **Multi-criteria Rating**: Rate service, cleanliness, punctuality separately
- **Verified Reviews**: System to verify genuine reviews from actual passengers
- **Moderation Tools**: Admin tools to manage and publish reviews

### User Management
- **Role-based Access**: Passenger, Customer Service Executive, Admin roles
- **Authentication**: Secure JWT-based authentication
- **Profile Management**: User profile and password management

## 🛠️ Technology Stack

### Backend
- **Node.js** with Express.js framework
- **MySQL** database with comprehensive schema
- **JWT** for authentication and authorization
- **bcryptjs** for password hashing
- **Helmet** for security headers
- **Rate Limiting** for API protection

### Frontend
- **HTML5** with semantic structure
- **Bootstrap 5** for responsive design
- **JavaScript ES6+** with modern async/await
- **Font Awesome** icons
- **Custom CSS** with modern design principles

### Security Features
- CORS protection
- Helmet security headers
- Rate limiting
- Input validation
- SQL injection prevention
- XSS protection

## 📋 Prerequisites

- Node.js (v14 or higher)
- MySQL (v8.0 or higher)
- npm or yarn package manager

## 🚀 Installation & Setup

### 1. Clone the Repository
```bash
git clone https://github.com/IT24100442/TrainSystem.git
cd TrainSystem
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Database Setup
```bash
# Create MySQL database
mysql -u root -p

# Run the schema
mysql -u root -p train_management < database/schema.sql
```

### 4. Environment Configuration
Create a `.env` file in the root directory:
```env
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=train_management

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=24h

# Server Configuration
PORT=3000
NODE_ENV=development

# Email Configuration (Optional)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
```

### 5. Start the Application
```bash
# Development mode with auto-restart
npm run dev

# Production mode
npm start
```

The application will be available at `http://localhost:3000`

## 👥 Demo Accounts

The system comes with pre-configured demo accounts:

### Passenger Account
- **Username**: `passenger1`
- **Password**: `password123`
- **Role**: Passenger
- **Features**: Submit concerns, view bookings, track refunds

### Customer Service Executive Account
- **Username**: `customer_service1`
- **Password**: `password123`
- **Role**: Customer Service
- **Features**: Manage concerns, process refunds, access all bookings

### Admin Account
- **Username**: `admin`
- **Password**: `password123`
- **Role**: Administrator
- **Features**: Full system access, user management, system configuration

## 🎯 Main User Scenarios

### Passenger Journey
1. **Login** to the system
2. **Submit a Concern** through the intuitive interface
3. **Track Progress** via real-time status updates
4. **Communicate** with customer service through messaging
5. **Receive Resolution** and provide feedback

### Customer Service Executive Journey
1. **Login** with customer service credentials
2. **View Dashboard** with key metrics and pending concerns
3. **Manage Concerns** - assign, update status, communicate with customers
4. **Process Refunds** - review, approve, and execute refund requests
5. **Access Train Information** - provide real-time updates to customers
6. **Search Bookings** - quickly find customer booking information

## 📊 System Architecture

### Database Schema
- **Users**: Authentication and user management
- **Customer Concerns**: Core concern tracking and management
- **Concern Messages**: Conversation threading
- **Refunds**: Complete refund processing workflow
- **Trains & Bookings**: Train information and booking management
- **Reviews**: Customer feedback system
- **Notifications**: Real-time user notifications

### API Endpoints

#### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile

#### Concerns Management
- `GET /api/concerns` - List concerns (filtered by role)
- `POST /api/concerns` - Submit new concern
- `GET /api/concerns/:id` - Get concern details with messages
- `POST /api/concerns/:id/messages` - Add message to concern
- `PUT /api/concerns/:id/status` - Update concern status
- `GET /api/concerns/stats/summary` - Get concern statistics

#### Refund Processing
- `POST /api/refunds` - Request refund
- `GET /api/refunds` - List refunds
- `GET /api/refunds/:id` - Get refund details
- `PUT /api/refunds/:id/process` - Process refund (CS/Admin only)

#### Train Information
- `GET /api/trains` - List all trains
- `GET /api/trains/:id` - Get train details
- `GET /api/trains/search/routes` - Search trains by route
- `POST /api/trains/:id/status` - Add status update (Admin only)

## 🎨 User Interface Features

### Responsive Design
- Mobile-first approach
- Bootstrap 5 grid system
- Adaptive navigation
- Touch-friendly interactions

### Modern UI Elements
- Gradient cards with hover effects
- Loading animations and spinners
- Status badges and priority indicators
- Interactive timeline for messages
- Real-time notifications
- Modal dialogs for detailed interactions

### Accessibility
- ARIA labels and roles
- Keyboard navigation support
- High contrast color schemes
- Screen reader compatible
- Focus management

## 🔒 Security Features

### Authentication & Authorization
- JWT token-based authentication
- Role-based access control (RBAC)
- Secure password hashing with bcrypt
- Session management

### API Security
- Rate limiting (100 requests per 15 minutes)
- CORS protection
- Helmet security headers
- Input validation and sanitization
- SQL injection prevention

### Data Protection
- Sensitive data encryption
- Secure database connections
- Environment variable configuration
- Error message sanitization

## 🧪 Testing

### Manual Testing Scenarios

1. **Passenger Concern Submission**
   - Register/Login as passenger
   - Submit various types of concerns
   - Track status updates
   - Communicate with support

2. **Customer Service Operations**
   - Login as customer service executive
   - View and manage concerns
   - Process refund requests
   - Update concern status
   - Search customer bookings

3. **Refund Processing**
   - Submit refund request as passenger
   - Review and approve as customer service
   - Track refund status

## 📈 Performance & Scalability

### Optimization Features
- Database indexing for fast queries
- Pagination for large datasets
- Efficient API design
- Minimal frontend bundle size
- Image optimization ready

### Scalability Considerations
- Stateless API design
- Database connection pooling
- Horizontal scaling ready
- Microservice architecture compatible

## 🔧 Configuration Options

### Environment Variables
- Database connection settings
- JWT configuration
- Email service setup
- File upload limits
- Rate limiting settings

### Feature Flags
- Email notifications
- File attachments
- Real-time updates
- Advanced search

## 📞 Support & Maintenance

### Logging
- Comprehensive error logging
- API request logging
- User activity tracking
- Performance monitoring ready

### Backup & Recovery
- Database backup procedures
- File backup strategies
- Disaster recovery planning

## 🚀 Deployment

### Development
```bash
npm run dev
```

### Production
```bash
npm start
```

### Docker (Optional)
```dockerfile
# Dockerfile included for containerized deployment
docker build -t train-management .
docker run -p 3000:3000 train-management
```

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📧 Contact

For support or questions about this project, please contact:
- Project Team: [Your Email]
- GitHub Issues: [Repository Issues URL]

---

**Built with ❤️ for efficient customer service management in the railway industry.**