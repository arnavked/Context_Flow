import 'dotenv/config'
import { z } from 'zod'
export const env = z.object({PORT:z.coerce.number().default(3001),NODE_ENV:z.string().default('development'),DATABASE_URL:z.string().min(1),DIRECT_URL:z.string().min(1),GEMINI_API_KEY:z.string().optional(),GEMINI_MODEL:z.string().optional(),SEMANTIC_SEARCH:z.string().optional(),SIGNUP_CODE:z.string().optional(),FRONTEND_URL:z.string().default('http://localhost:5173')}).parse(process.env)
