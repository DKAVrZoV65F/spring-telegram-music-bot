// src/pages/api/songs.ts
import { Pool } from 'pg';
import type { NextApiRequest, NextApiResponse } from 'next';

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: parseInt(process.env.DB_PORT || '5432'),
  ssl: true
});

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const userId = req.query.user_id as string;

  if (!userId) {
    return res.status(400).json({ error: 'User ID is required' });
  }

  try {
    const client = await pool.connect();
    
    try {
      const result = await client.query(
        `SELECT id, filename, original_name, path 
         FROM audio_file 
         WHERE user_id = $1 
         ORDER BY uploaded_at DESC`,
        [userId]
      );

      res.status(200).json({ songs: result.rows });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}