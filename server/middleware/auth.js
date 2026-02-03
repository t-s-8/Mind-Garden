import jwt from 'jsonwebtoken';

export const protect = async (req, res, next) => {
  let token;
  
  // Check if token exists in the headers
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      
      // Verify token with your secret
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Attach the user ID to the request object
      req.user = decoded;
      next();
    } catch (error) {
      res.status(401).json({ error: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    res.status(401).json({ error: 'Not authorized, no token' });
  }
};