import { randomUUID } from 'node:crypto'
import type { Request,Response,NextFunction } from 'express'
export function requestId(req:Request,res:Response,next:NextFunction){const supplied=req.header('x-request-id');const id=supplied&&/^[\w.-]{1,100}$/.test(supplied)?supplied:randomUUID();res.setHeader('X-Request-ID',id);res.locals.requestId=id;next()}
