const fs = require('fs');
const path = require('path');
const dbPath = path.join(__dirname, '..', 'data', 'app.db');
if (fs.existsSync(dbPath)) fs.rmSync(dbPath);
require('../src/db');
console.log('Database reset and seeded.');
