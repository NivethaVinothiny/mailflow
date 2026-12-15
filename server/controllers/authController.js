import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import { isValidEmail } from '../utils/validation.js';

// Compared against when the email is unknown, so both cases take a similar time.
const DUMMY_HASH = bcrypt.hashSync('no-such-admin', 12);

export async function login(req, res) {
  const { email, password } = req.body || {};

  // Type checks also block objects such as {"$ne": null} from reaching MongoDB.
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }
  if (!isValidEmail(email.trim())) {
    return res.status(400).json({ message: 'Enter a valid email address' });
  }

  const admin = await Admin.findOne({ email: email.trim().toLowerCase() });
  const matches = await bcrypt.compare(password, admin?.passwordHash || DUMMY_HASH);

  if (!admin || !matches) {
    return res.status(401).json({ message: 'Incorrect email or password' });
  }

  const token = jwt.sign({ sub: String(admin._id), email: admin.email }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
  });

  res.json({ token, admin: { email: admin.email } });
}
